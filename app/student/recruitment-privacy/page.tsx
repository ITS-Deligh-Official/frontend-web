"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";

import type { FormEvent } from "react";

import {
  ShieldCheck,
  RefreshCcw,
  LockKeyhole,
  Eye,
  Save,
} from "lucide-react";

const API = "/api/backend/v1/student/recruitment-privacy";
const CONSENT_VERSION = 1;

type Preferences = {
  discoverable: boolean;
  shareAssessmentScores: boolean;
  shareLearningProgress: boolean;
  consentVersion: number;
};

type PrivacyState = Preferences & {
  updatedAt?: string | null;
};

type ApiEnvelope = {
  success?: boolean;
  data?: unknown;
  message?: string;
};

const PRIVATE: Preferences = {
  discoverable: false,
  shareAssessmentScores: false,
  shareLearningProgress: false,
  consentVersion: CONSENT_VERSION,
};

function validatePrivacy(value: unknown): PrivacyState {
  if (!value || typeof value !== "object") {
    throw new Error("Invalid privacy settings response.");
  }

  const row = value as Partial<PrivacyState>;

  if (
    typeof row.discoverable !== "boolean" ||
    typeof row.shareAssessmentScores !== "boolean" ||
    typeof row.shareLearningProgress !== "boolean" ||
    !Number.isInteger(row.consentVersion)
  ) {
    throw new Error("Invalid privacy preference values.");
  }

  if (row.consentVersion !== CONSENT_VERSION) {
    throw new Error(
      "The consent policy has changed. Reload the updated application before changing preferences.",
    );
  }

  if (
    !row.discoverable &&
    (row.shareAssessmentScores || row.shareLearningProgress)
  ) {
    throw new Error("Inconsistent privacy preference state.");
  }

  return {
    discoverable: row.discoverable,
    shareAssessmentScores: row.shareAssessmentScores,
    shareLearningProgress: row.shareLearningProgress,
    consentVersion: CONSENT_VERSION,
    updatedAt:
      typeof row.updatedAt === "string"
        ? row.updatedAt
        : null,
  };
}

function payload(state: PrivacyState): Preferences {
  return {
    discoverable: state.discoverable,
    shareAssessmentScores: state.shareAssessmentScores,
    shareLearningProgress: state.shareLearningProgress,
    consentVersion: CONSENT_VERSION,
  };
}

function samePreferences(
  left: Preferences,
  right: Preferences,
): boolean {
  return (
    left.discoverable === right.discoverable &&
    left.shareAssessmentScores === right.shareAssessmentScores &&
    left.shareLearningProgress === right.shareLearningProgress &&
    left.consentVersion === right.consentVersion
  );
}

function errorMessage(error: unknown): string {
  return error instanceof Error
    ? error.message
    : "Unable to complete the request.";
}

async function requestPrivacy(
  method: "GET" | "PUT",
  preferences?: Preferences,
  signal?: AbortSignal,
): Promise<PrivacyState> {
  const controller = new AbortController();

  const cancel = () => controller.abort();

  if (signal?.aborted) controller.abort();

  signal?.addEventListener("abort", cancel, {
    once: true,
  });

  const timer = setTimeout(cancel, 60000);

  try {
    const response = await fetch(API, {
      method,
      credentials: "same-origin",
      cache: "no-store",
      signal: controller.signal,
      headers: {
        Accept: "application/json",
        ...(method === "PUT"
          ? { "Content-Type": "application/json" }
          : {}),
      },
      ...(method === "PUT"
        ? { body: JSON.stringify(preferences) }
        : {}),
    });

    const result = (await response
      .json()
      .catch(() => null)) as ApiEnvelope | null;

    if (response.status === 401) {
      throw new Error(
        "Your session has expired. Please sign in again.",
      );
    }

    if (response.status === 403) {
      throw new Error(
        "You do not currently have permission to manage recruitment privacy. Contact support.",
      );
    }

    if (
      !response.ok ||
      result?.success !== true ||
      result.data == null
    ) {
      throw new Error(
        result?.message ||
        `Privacy request failed (${response.status}).`,
      );
    }

    return validatePrivacy(result.data);
  } catch (error) {
    if (controller.signal.aborted) {
      throw new Error(
        "The request was interrupted or timed out. Refresh to verify the saved preferences.",
      );
    }

    throw error;
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener("abort", cancel);
  }
}

export default function RecruitmentPrivacyPage() {
  const [baseline, setBaseline] =
    useState<PrivacyState | null>(null);

  const [draft, setDraft] =
    useState<Preferences>(PRIVATE);

  const [loading, setLoading] = useState(true);
  const [loaded, setLoaded] = useState(false);
  const [saving, setSaving] = useState(false);

  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const activeRequest = useRef<AbortController | null>(null);
  const mutationLock = useRef(false);
  const mounted = useRef(false);

  const refresh = useCallback(async () => {
    activeRequest.current?.abort();

    const controller = new AbortController();
    activeRequest.current = controller;

    setLoading(true);
    setLoaded(false);
    setBaseline(null);
    setDraft({ ...PRIVATE });
    setError("");

    try {
      const state = await requestPrivacy(
        "GET",
        undefined,
        controller.signal,
      );

      if (!controller.signal.aborted && mounted.current) {
        setBaseline(state);
        setDraft(payload(state));
        setLoaded(true);
      }
    } catch (err) {
      if (!controller.signal.aborted && mounted.current) {
        setError(errorMessage(err));
      }
    } finally {
      if (!controller.signal.aborted && mounted.current) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    mounted.current = true;

    void refresh();

    return () => {
      mounted.current = false;
      activeRequest.current?.abort();
    };
  }, [refresh]);

  const dirty =
    baseline !== null &&
    !samePreferences(baseline, draft);

  function changeDiscoverability(enabled: boolean) {
    if (!loaded || saving) return;

    setNotice("");

    setDraft((current) => ({
      ...current,
      discoverable: enabled,

      shareAssessmentScores:
        enabled ? current.shareAssessmentScores : false,

      shareLearningProgress:
        enabled ? current.shareLearningProgress : false,
    }));
  }

  function resetToPrivate() {
    if (!loaded || saving) return;

    setNotice("");
    setDraft({ ...PRIVATE });
  }

  function reload() {
    if (mutationLock.current) return;

    if (
      dirty &&
      !window.confirm("Discard unsaved privacy changes?")
    ) {
      return;
    }

    setNotice("");
    void refresh();
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (
      mutationLock.current ||
      !loaded ||
      loading ||
      !dirty ||
      !baseline
    ) {
      return;
    }

    if (
      !draft.discoverable &&
      (
        draft.shareAssessmentScores ||
        draft.shareLearningProgress
      )
    ) {
      setError("Academic sharing requires recruitment visibility.");
      return;
    }

    const next = { ...draft };

    const expandsSharing =
      (!baseline.discoverable && next.discoverable) ||
      (
        !baseline.shareAssessmentScores &&
        next.shareAssessmentScores
      ) ||
      (
        !baseline.shareLearningProgress &&
        next.shareLearningProgress
      );

    if (
      expandsSharing &&
      !window.confirm(
        "Save these recruitment sharing choices? Authorized recruiters may see your name and the eligible academic information you choose to share. You can change these preferences later.",
      )
    ) {
      return;
    }

    mutationLock.current = true;
    setSaving(true);
    setError("");
    setNotice("");

    const controller = new AbortController();
    activeRequest.current = controller;

    try {
      const result = await requestPrivacy(
        "PUT",
        next,
        controller.signal,
      );

      if (!samePreferences(result, next)) {
        throw new Error(
          "Unexpected saved preference state. Refresh before making another change.",
        );
      }

      if (mounted.current && !controller.signal.aborted) {
        setBaseline(result);
        setDraft(payload(result));

        setNotice(
          result.discoverable
            ? "Recruitment privacy preferences saved."
            : "Your profile is now private in the recruiter talent directory.",
        );
      }
    } catch (err) {
      if (mounted.current) {
        setError(errorMessage(err));
        setLoaded(false);
        setBaseline(null);
        setDraft({ ...PRIVATE });
      }
    } finally {
      mutationLock.current = false;

      if (mounted.current) {
        setSaving(false);
      }
    }
  }

  return (
    <main className="mx-auto max-w-4xl space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="mb-3 flex items-center gap-2 text-secondary">
            <ShieldCheck className="h-6 w-6" />
            <span className="text-xs font-semibold uppercase tracking-widest">
              Student privacy
            </span>
          </div>

          <h1 className="font-display text-3xl font-bold text-primary">
            Recruitment Privacy
          </h1>

          <p className="mt-2 max-w-2xl text-sm leading-6 text-grey-60">
            Choose whether authorized recruiters can discover your
            profile and see eligible academic information.
            Sharing is optional.
          </p>
        </div>

        <button
          type="button"
          disabled={loading || saving}
          onClick={reload}
          className="inline-flex items-center gap-2 rounded-lg border border-grey-30 px-4 py-2 text-sm font-semibold disabled:opacity-50"
        >
          <RefreshCcw className="h-4 w-4" />
          Refresh
        </button>
      </header>

      {error && (
        <p
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800"
        >
          {error}
        </p>
      )}

      {notice && (
        <p
          role="status"
          className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900"
        >
          {notice}
        </p>
      )}

      {loading ? (
        <p role="status" className="text-sm text-grey-60">
          Loading saved privacy preferences...
        </p>
      ) : !loaded || !baseline ? (
        <section className="rounded-xl border border-grey-20 bg-white p-6">
          <h2 className="font-semibold text-primary">
            Privacy settings unavailable
          </h2>

          <p className="mt-2 text-sm leading-6 text-grey-60">
            Your current saved visibility could not be verified.
            No preference changes can be submitted until the
            settings are successfully loaded.
          </p>
        </section>
      ) : (
        <form onSubmit={(event) => void save(event)} className="space-y-5">
          <section className="rounded-xl border border-grey-20 bg-white p-5">
            <div className="flex items-center gap-3">
              {baseline.discoverable ? (
                <Eye className="h-6 w-6 text-secondary" />
              ) : (
                <LockKeyhole className="h-6 w-6 text-secondary" />
              )}

              <div>
                <p className="text-xs text-grey-60">
                  Current saved visibility
                </p>

                <h2 className="mt-1 text-lg font-semibold text-primary">
                  {baseline.discoverable
                    ? "Discoverable"
                    : "Private"}
                </h2>
              </div>
            </div>

            {baseline.updatedAt && (
              <p className="mt-3 text-xs text-grey-60">
                Last updated: {baseline.updatedAt}
              </p>
            )}
          </section>

          <section className="divide-y divide-grey-20 rounded-xl border border-grey-20 bg-white px-5">
            <label className="flex items-start justify-between gap-4 py-5">
              <span>
                <span className="block font-semibold text-primary">
                  Allow recruiters to discover my profile
                </span>

                <span className="mt-2 block text-sm leading-6 text-grey-60">
                  Authorized recruiters may discover your name
                  and candidate profile in the talent directory.
                  Your institution name is not shared in this
                  directory.
                </span>
              </span>

              <input
                type="checkbox"
                checked={draft.discoverable}
                disabled={saving}
                onChange={(event) =>
                  changeDiscoverability(event.target.checked)
                }
                className="mt-1 h-5 w-5 shrink-0 accent-indigo-700"
              />
            </label>

            <label className="flex items-start justify-between gap-4 py-5">
              <span>
                <span className="block font-semibold text-primary">
                  Share assessment scores
                </span>

                <span className="mt-2 block text-sm leading-6 text-grey-60">
                  Share eligible completed public-learning
                  assessment results, including derived
                  readiness and verification information.
                </span>
              </span>

              <input
                type="checkbox"
                checked={draft.shareAssessmentScores}
                disabled={saving || !draft.discoverable}
                onChange={(event) => {
                  const checked = event.target.checked;

                  setNotice("");

                  setDraft((current) => ({
                    ...current,
                    shareAssessmentScores:
                      current.discoverable && checked,
                  }));
                }}
                className="mt-1 h-5 w-5 shrink-0 accent-indigo-700 disabled:opacity-40"
              />
            </label>

            <label className="flex items-start justify-between gap-4 py-5">
              <span>
                <span className="block font-semibold text-primary">
                  Share learning progress
                </span>

                <span className="mt-2 block text-sm leading-6 text-grey-60">
                  Share eligible learning progress from public
                  courses permitted by the platform.
                </span>
              </span>

              <input
                type="checkbox"
                checked={draft.shareLearningProgress}
                disabled={saving || !draft.discoverable}
                onChange={(event) => {
                  const checked = event.target.checked;

                  setNotice("");

                  setDraft((current) => ({
                    ...current,
                    shareLearningProgress:
                      current.discoverable && checked,
                  }));
                }}
                className="mt-1 h-5 w-5 shrink-0 accent-indigo-700 disabled:opacity-40"
              />
            </label>
          </section>

          <section className="rounded-xl border border-grey-20 bg-white p-5">
            <h2 className="font-semibold text-primary">
              About your consent
            </h2>

            <div className="mt-3 space-y-2 text-sm leading-6 text-grey-60">
              <p>
                Recruitment visibility is optional.
                Accounts without recorded sharing preferences
                are private by default.
              </p>

              <p>
                Disabling recruitment visibility also disables
                academic information sharing in the talent directory.
                Changes take effect after they are successfully saved.
              </p>

              <p>
                Withdrawal does not erase information previously
                viewed or copied by a recruiter. Existing job
                applications are handled separately from talent
                directory discoverability.
              </p>

              <p className="text-xs">
                Consent policy version: {CONSENT_VERSION}.
                Preference changes are recorded in the audit trail.
              </p>
            </div>
          </section>

          <section className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-sm font-medium text-primary">
                Selected visibility:
                {" "}
                {draft.discoverable
                  ? "Discoverable"
                  : "Private"}
              </p>

              <p className="mt-1 text-xs text-grey-60">
                {dirty
                  ? "You have unsaved changes."
                  : "No unsaved changes."}
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={saving}
                onClick={resetToPrivate}
                className="rounded-lg border border-grey-30 px-4 py-2 text-sm font-semibold disabled:opacity-50"
              >
                Reset to private
              </button>

              <button
                type="button"
                disabled={saving || !dirty}
                onClick={() => {
                  setDraft(payload(baseline));
                  setNotice("");
                }}
                className="rounded-lg border border-grey-30 px-4 py-2 text-sm font-semibold disabled:opacity-50"
              >
                Discard changes
              </button>

              <button
                type="submit"
                disabled={saving || !dirty}
                className="inline-flex items-center gap-2 rounded-lg bg-secondary px-5 py-2 text-sm font-semibold text-white disabled:opacity-50"
              >
                <Save className="h-4 w-4" />
                {saving ? "Saving..." : "Save preferences"}
              </button>
            </div>
          </section>
        </form>
      )}
    </main>
  );
}