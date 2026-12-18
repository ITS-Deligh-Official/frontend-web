"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import {
  Users,
  RefreshCcw,
  ShieldCheck,
  UserPlus,
  UserMinus,
} from "lucide-react";

type Representative = {
  userId: string;
  organizationId: string;
  fullName: string;
  email: string;
  active: boolean;
  locked: boolean;
  emailVerified: boolean;
};

type ApiEnvelope<T> = {
  success?: boolean;
  data?: T;
  message?: string;
};

type MutationResult = {
  organizationId: string;
  userId: string;
  updated: boolean;
  remainingEligibleRepresentatives?: number;
};

const ROOT = "/api/backend/v1/super-admin/control-v2/organizations";

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function errorText(error: unknown): string {
  return error instanceof Error
    ? error.message
    : "Unable to complete the request.";
}

async function request<T>(
  path: string,
  method = "GET",
  body?: unknown,
  signal?: AbortSignal,
): Promise<T> {
  const response = await fetch(`${ROOT}${path}`, {
    method,
    credentials: "same-origin",
    cache: "no-store",
    signal,
    headers: {
      Accept: "application/json",
      ...(body === undefined
        ? {}
        : { "Content-Type": "application/json" }),
    },
    ...(body === undefined
      ? {}
      : { body: JSON.stringify(body) }),
  });

  const result = (await response
    .json()
    .catch(() => null)) as ApiEnvelope<T> | null;

  if (response.status === 401) {
    throw new Error("Your session expired. Please log in again.");
  }

  if (response.status === 403) {
    throw new Error("You are not authorized to manage these representatives.");
  }

  if (!response.ok || result?.success !== true || result.data == null) {
    throw new Error(
      result?.message || `Request failed (${response.status}).`,
    );
  }

  return result.data;
}

function validReason(reason: string): boolean {
  const size = reason.trim().length;
  return size >= 12 && size <= 500;
}

function isRepresentative(
  value: unknown,
  organizationId: string,
): value is Representative {
  if (!value || typeof value !== "object") return false;

  const row = value as Partial<Representative>;

  return (
    typeof row.userId === "string" &&
    UUID_PATTERN.test(row.userId) &&
    row.organizationId === organizationId &&
    typeof row.fullName === "string" &&
    typeof row.email === "string" &&
    typeof row.active === "boolean" &&
    typeof row.locked === "boolean" &&
    typeof row.emailVerified === "boolean"
  );
}

const inputClass =
  "mt-2 w-full rounded-xl border border-slate-300 bg-white px-3 py-3 text-sm text-slate-900 outline-none focus:border-indigo-600 focus:ring-2 focus:ring-indigo-100";

const primaryButton =
  "inline-flex min-h-10 items-center justify-center gap-2 rounded-xl bg-indigo-700 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-800 disabled:cursor-not-allowed disabled:opacity-50";

const secondaryButton =
  "inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50";

export default function InstitutionRepresentatives({
  organizationId,
  organizationName,
  organizationStatus,
  onClose,
  onChanged,
}: {
  organizationId: string;
  organizationName: string;
  organizationStatus: string;
  onClose: () => void;
  onChanged: () => Promise<void>;
}) {
  const [items, setItems] = useState<Representative[]>([]);
  const [loading, setLoading] = useState(true);
  const [loaded, setLoaded] = useState(false);
  const [working, setWorking] = useState(false);

  const [email, setEmail] = useState("");
  const [reason, setReason] = useState("");

  const [selected, setSelected] =
    useState<Representative | null>(null);

  const [revokeReason, setRevokeReason] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const activeRequest = useRef<AbortController | null>(null);
  const mutationLock = useRef(false);

  const base = `/${encodeURIComponent(organizationId)}/representatives`;

  const load = useCallback(async () => {
    activeRequest.current?.abort();

    const controller = new AbortController();
    activeRequest.current = controller;

    setLoading(true);
    setLoaded(false);
    setError("");
    setItems([]);

    try {
      if (!UUID_PATTERN.test(organizationId)) {
        throw new Error("Invalid organization identifier.");
      }

      const data = await request<unknown>(
        base,
        "GET",
        undefined,
        controller.signal,
      );

      if (
        !Array.isArray(data) ||
        !data.every((row) =>
          isRepresentative(row, organizationId),
        )
      ) {
        throw new Error(
          "The service returned an invalid representative list.",
        );
      }

      if (!controller.signal.aborted) {
        setItems(data);
        setLoaded(true);
      }
    } catch (err) {
      if (!controller.signal.aborted) {
        setError(errorText(err));
      }
    } finally {
      if (!controller.signal.aborted) {
        setLoading(false);
      }
    }
  }, [base, organizationId]);

  useEffect(() => {
    void load();

    return () => {
      activeRequest.current?.abort();
    };
  }, [load]);

  function validateResult(
    result: MutationResult,
    expectedUserId?: string,
  ) {
    if (
      result.organizationId !== organizationId ||
      typeof result.userId !== "string" ||
      !UUID_PATTERN.test(result.userId) ||
      typeof result.updated !== "boolean" ||
      (expectedUserId !== undefined &&
        result.userId !== expectedUserId)
    ) {
      throw new Error(
        "The service returned an invalid mutation response. Refresh before retrying.",
      );
    }
  }

  async function authorize(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (mutationLock.current || !loaded || loading) return;

    const normalizedEmail = email.trim().toLowerCase();

    if (
      organizationStatus !== "active" ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail) ||
      normalizedEmail.length > 254 ||
      !validReason(reason)
    ) {
      setError(
        "An active organization, verified account email and a reason of 12-500 characters are required.",
      );
      return;
    }

    if (
      !window.confirm(
        `Authorize ${normalizedEmail} as a representative of ${organizationName}? This action is audited.`,
      )
    ) {
      return;
    }

    mutationLock.current = true;
    setWorking(true);
    setError("");
    setNotice("");

    try {
      const result = await request<MutationResult>(
        base,
        "POST",
        {
          email: normalizedEmail,
          reason: reason.trim(),
        },
      );

      validateResult(result);

      setNotice(
        result.updated
          ? "Representative authorized. Institution approval remains a separate process."
          : "This account is already an authorized representative.",
      );

      setEmail("");
      setReason("");

      await load();
      await onChanged();
    } catch (err) {
      setError(errorText(err));
    } finally {
      mutationLock.current = false;
      setWorking(false);
    }
  }

  async function revoke(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (
      mutationLock.current ||
      !selected ||
      !loaded ||
      loading
    ) {
      return;
    }

    const target = selected;

    if (!validReason(revokeReason)) {
      setError("Provide an audit reason of 12-500 characters.");
      return;
    }

    if (
      !window.confirm(
        `Remove institution access for ${target.email}? This does not delete their account. The change is audited.`,
      )
    ) {
      return;
    }

    mutationLock.current = true;
    setWorking(true);
    setError("");
    setNotice("");

    try {
      const result = await request<MutationResult>(
        `${base}/${encodeURIComponent(target.userId)}/revoke`,
        "POST",
        {
          reason: revokeReason.trim(),
        },
      );

      validateResult(result, target.userId);

      setNotice(
        result.updated
          ? "Institution representative access removed."
          : "No representative access change was required.",
      );

      setSelected(null);
      setRevokeReason("");

      await load();
      await onChanged();
    } catch (err) {
      setError(errorText(err));
    } finally {
      mutationLock.current = false;
      setWorking(false);
    }
  }

  const eligible = items.filter(
    (item) =>
      item.active &&
      !item.locked &&
      item.emailVerified,
  ).length;

  const busy = loading || working;

  return (
    <section className="rounded-[22px] border border-slate-200 bg-white p-5 shadow-sm">
      <header className="mb-5 flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="mb-2 flex items-center gap-2 text-indigo-700">
            <Users className="h-5 w-5" />
            <span className="text-xs font-bold uppercase tracking-widest">
              Institution access
            </span>
          </div>

          <h2 className="text-xl font-semibold text-slate-900">
            {organizationName}
          </h2>

          <p className="mt-2 break-all text-xs text-slate-500">
            Organization: {organizationId}
          </p>

          <p className="mt-1 text-sm text-slate-600">
            Status: {organizationStatus}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            className={secondaryButton}
            disabled={busy}
            onClick={() => void load()}
          >
            <RefreshCcw className="h-4 w-4" />
            Refresh
          </button>

          <button
            type="button"
            className={secondaryButton}
            disabled={working}
            onClick={onClose}
          >
            Close
          </button>
        </div>
      </header>

      <div className="mb-5 rounded-xl border border-indigo-100 bg-indigo-50 p-4 text-sm text-indigo-900">
        <ShieldCheck className="mr-2 inline h-4 w-4" />
        Representatives must have existing verified accounts.
        Organization approval is managed separately.
        Every access change requires an audit reason.
      </div>

      {error && (
        <p
          role="alert"
          className="mb-4 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800"
        >
          {error}
        </p>
      )}

      {notice && (
        <p
          role="status"
          className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800"
        >
          {notice}
        </p>
      )}

      <div className="mb-6 grid gap-3 sm:grid-cols-2">
        <div className="rounded-xl border border-slate-200 p-4">
          <p className="text-xs text-slate-500">
            Assigned representatives
          </p>
          <p className="mt-1 text-2xl font-semibold text-slate-900">
            {loaded ? items.length : "--"}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 p-4">
          <p className="text-xs text-slate-500">
            Eligible representatives
          </p>
          <p className="mt-1 text-2xl font-semibold text-indigo-700">
            {loaded ? eligible : "--"}
          </p>
        </div>
      </div>

      <form
        onSubmit={(event) => void authorize(event)}
        className="mb-6 space-y-4 rounded-xl border border-slate-200 p-4"
      >
        <h3 className="font-semibold text-slate-900">
          Authorize representative
        </h3>

        {organizationStatus !== "active" && (
          <p className="text-sm text-slate-600">
            New authorization is unavailable while this
            organization is suspended.
          </p>
        )}

        <label className="block text-sm font-medium text-slate-700">
          Existing verified account email
          <input
            type="email"
            required
            maxLength={254}
            value={email}
            disabled={busy}
            onChange={(event) => setEmail(event.target.value)}
            className={inputClass}
          />
        </label>

        <label className="block text-sm font-medium text-slate-700">
          Audit reason (12-500 characters)
          <textarea
            required
            minLength={12}
            maxLength={500}
            rows={3}
            value={reason}
            disabled={busy}
            onChange={(event) => setReason(event.target.value)}
            className={inputClass}
          />
        </label>

        <button
          type="submit"
          className={primaryButton}
          disabled={
            busy ||
            !loaded ||
            organizationStatus !== "active" ||
            !email.trim() ||
            !validReason(reason)
          }
        >
          <UserPlus className="h-4 w-4" />
          Authorize representative
        </button>
      </form>

      <h3 className="mb-3 font-semibold text-slate-900">
        Current representatives
      </h3>

      {loading ? (
        <p role="status" className="py-5 text-sm text-slate-500">
          Loading authorized representative records...
        </p>
      ) : !loaded ? (
        <p className="py-5 text-sm text-slate-500">
          Representative records are unavailable. Refresh to retry.
        </p>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-slate-200">
          <table className="w-full min-w-[650px] text-left text-sm">
            <thead className="bg-slate-50 text-slate-600">
              <tr>
                <th className="px-4 py-3">Account</th>
                <th className="px-4 py-3">Active</th>
                <th className="px-4 py-3">Locked</th>
                <th className="px-4 py-3">Verified</th>
                <th className="px-4 py-3">Action</th>
              </tr>
            </thead>

            <tbody>
              {items.length === 0 ? (
                <tr>
                  <td
                    colSpan={5}
                    className="px-4 py-8 text-center text-slate-500"
                  >
                    No representatives assigned.
                  </td>
                </tr>
              ) : (
                items.map((item) => (
                  <tr
                    key={item.userId}
                    className="border-t border-slate-100"
                  >
                    <td className="px-4 py-3">
                      <p className="font-medium text-slate-900">
                        {item.fullName}
                      </p>
                      <p className="break-all text-xs text-slate-500">
                        {item.email}
                      </p>
                    </td>

                    <td className="px-4 py-3">
                      {item.active ? "Yes" : "No"}
                    </td>

                    <td className="px-4 py-3">
                      {item.locked ? "Yes" : "No"}
                    </td>

                    <td className="px-4 py-3">
                      {item.emailVerified ? "Yes" : "No"}
                    </td>

                    <td className="px-4 py-3">
                      <button
                        type="button"
                        className="rounded-lg border border-rose-200 px-3 py-2 text-xs font-semibold text-rose-700 disabled:opacity-40"
                        disabled={
                          busy ||
                          eligible -
                            Number(
                              item.active &&
                              !item.locked &&
                              item.emailVerified,
                            ) < 1
                        }
                        onClick={() => {
                          setSelected(item);
                          setRevokeReason("");
                          setError("");
                        }}
                      >
                        Revoke access
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {loaded && eligible <= 1 && (
        <p className="mt-3 text-xs leading-5 text-slate-500">
          The final eligible representative cannot be removed.
          Authorize another eligible representative first.
          The backend also protects the last account role.
        </p>
      )}

      {selected && (
        <form
          onSubmit={(event) => void revoke(event)}
          className="mt-5 space-y-4 rounded-xl border border-rose-200 bg-rose-50 p-4"
        >
          <h3 className="font-semibold text-rose-900">
            Revoke institution access
          </h3>

          <p className="text-sm text-slate-700">
            {selected.fullName} ({selected.email})
          </p>

          <label className="block text-sm font-medium text-slate-700">
            Mandatory audit reason
            <textarea
              required
              minLength={12}
              maxLength={500}
              rows={3}
              value={revokeReason}
              disabled={busy}
              onChange={(event) =>
                setRevokeReason(event.target.value)
              }
              className={inputClass}
            />
          </label>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={working}
              className={secondaryButton}
              onClick={() => {
                setSelected(null);
                setRevokeReason("");
              }}
            >
              Cancel
            </button>

            <button
              type="submit"
              disabled={
                busy ||
                !loaded ||
                !items.some(
                  (item) => item.userId === selected.userId,
                ) ||
                !validReason(revokeReason)
              }
              className="inline-flex items-center gap-2 rounded-xl bg-rose-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
            >
              <UserMinus className="h-4 w-4" />
              Confirm revocation
            </button>
          </div>
        </form>
      )}
    </section>
  );
}