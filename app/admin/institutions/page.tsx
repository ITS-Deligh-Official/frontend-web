"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  institutionCampusService,
  type InstitutionReview,
} from "@/services/institution-campus.service";

function errorMessage(err: unknown): string {
  if (err && typeof err === "object" && "response" in err) {
    const response = (
      err as { response?: { data?: { message?: string } } }
    ).response;

    if (response?.data?.message) {
      return response.data.message;
    }
  }

  return err instanceof Error
    ? err.message
    : "Request failed.";
}

function validReason(reason: string): boolean {
  const size = reason.trim().length;
  return size >= 8 && size <= 1000;
}

function isReview(value: unknown): value is InstitutionReview {
  if (!value || typeof value !== "object") return false;

  const row = value as Partial<InstitutionReview>;

  return (
    typeof row.id === "string" &&
    typeof row.name === "string" &&
    typeof row.code === "string" &&
    typeof row.status === "string" &&
    (
      row.reviewStatus === "UNREVIEWED" ||
      row.reviewStatus === "APPROVED" ||
      row.reviewStatus === "REVOKED"
    ) &&
    (
      row.reviewNote === null ||
      typeof row.reviewNote === "string"
    )
  );
}

export default function AdminInstitutionsPage() {
  const [items, setItems] = useState<InstitutionReview[]>([]);
  const [reasons, setReasons] = useState<Record<string, string>>({});

  const [working, setWorking] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loaded, setLoaded] = useState(false);

  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const mutationLock = useRef(false);
  const loadGeneration = useRef(0);

  const refresh = useCallback(async () => {
    const generation = ++loadGeneration.current;

    setLoading(true);
    setLoaded(false);
    setError("");
    setItems([]);

    try {
      const result =
        await institutionCampusService.adminOrganizations();

      if (
        !Array.isArray(result) ||
        !result.every(isReview)
      ) {
        throw new Error(
          "Invalid institution review response.",
        );
      }

      if (generation === loadGeneration.current) {
        setItems(result);
        setLoaded(true);
      }
    } catch (err) {
      if (generation === loadGeneration.current) {
        setError(errorMessage(err));
      }
    } finally {
      if (generation === loadGeneration.current) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    void refresh();

    return () => {
      loadGeneration.current += 1;
    };
  }, [refresh]);

  async function decide(
    item: InstitutionReview,
    approve: boolean,
  ) {
    if (
      mutationLock.current ||
      !loaded ||
      loading
    ) {
      return;
    }

    const reason = (reasons[item.id] ?? "").trim();

    if (!validReason(reason)) {
      setError(
        "Decision reason must contain 8-1000 characters.",
      );
      return;
    }

    if (approve && item.status !== "active") {
      setError("Only active organizations can be approved.");
      return;
    }

    if (
      (approve && item.reviewStatus === "APPROVED") ||
      (!approve && item.reviewStatus !== "APPROVED")
    ) {
      setError("This decision is not applicable to the current state.");
      return;
    }

    if (
      !window.confirm(
        `${approve ? "Approve" : "Revoke approval for"} ${item.name}? This decision is recorded in the audit trail.`,
      )
    ) {
      return;
    }

    mutationLock.current = true;
    setWorking(true);
    setError("");
    setNotice("");

    try {
      const result =
        await institutionCampusService.reviewOrganization(
          item.id,
          approve,
          reason,
        );

      const expected = approve ? "APPROVED" : "REVOKED";

      if (
        !result ||
        result.institutionId !== item.id ||
        result.status !== expected
      ) {
        throw new Error(
          "Unexpected decision response. Refresh to verify the current approval state.",
        );
      }

      setNotice(
        `${item.name}: ${approve ? "approved" : "revoked"}. Decision recorded.`,
      );

      setReasons((current) => ({
        ...current,
        [item.id]: "",
      }));

      await refresh();
    } catch (err) {
      setLoaded(false);
      setItems([]);
      setError(errorMessage(err));
    } finally {
      mutationLock.current = false;
      setWorking(false);
    }
  }

  const counts = {
    unreviewed: items.filter(
      (item) => item.reviewStatus === "UNREVIEWED",
    ).length,

    approved: items.filter(
      (item) => item.reviewStatus === "APPROVED",
    ).length,

    revoked: items.filter(
      (item) => item.reviewStatus === "REVOKED",
    ).length,
  };

  return (
    <main className="space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-bold text-primary">
            Institution authorization
          </h1>

          <p className="mt-2 max-w-3xl text-sm leading-6 text-grey-60">
            Review organization identity and partnership evidence
            before recording an independent approval decision.
            Creating an active organization does not automatically
            authorize institutional access.
          </p>
        </div>

        <button
          type="button"
          disabled={loading || working}
          onClick={() => void refresh()}
          className="rounded-lg border border-grey-30 px-4 py-2 text-sm font-semibold disabled:opacity-50"
        >
          Refresh
        </button>
      </header>

      {error && (
        <p role="alert" className="rounded-lg border border-red-300 bg-red-50 p-3 text-sm text-red-800">
          {error}
        </p>
      )}

      {notice && (
        <p role="status" className="rounded-lg border border-grey-20 bg-white p-3 text-sm">
          {notice}
        </p>
      )}

      <div className="grid gap-3 sm:grid-cols-3">
        {[
          ["Unreviewed", counts.unreviewed],
          ["Approved", counts.approved],
          ["Revoked", counts.revoked],
        ].map(([label, count]) => (
          <section key={label} className="rounded-xl border border-grey-20 bg-white p-4">
            <p className="text-sm text-grey-60">{label}</p>

            <p className="mt-2 text-2xl font-bold text-primary">
              {loaded ? count : "--"}
            </p>
          </section>
        ))}
      </div>

      {loading ? (
        <p role="status" className="text-sm text-grey-60">
          Loading institution review records...
        </p>
      ) : !loaded ? (
        <p className="text-sm text-grey-60">
          Institution review records are unavailable.
          Refresh before making a decision.
        </p>
      ) : items.length === 0 ? (
        <p className="rounded-xl border border-grey-20 bg-white p-6 text-sm text-grey-60">
          No institution records are available for review.
        </p>
      ) : (
        <div className="space-y-3">
          {items.map((item) => {
            const reason = reasons[item.id] ?? "";

            return (
              <section key={item.id} className="space-y-4 rounded-xl border border-grey-20 bg-white p-5">
                <div className="flex flex-wrap justify-between gap-3">
                  <div>
                    <h2 className="text-lg font-semibold">
                      {item.name}
                    </h2>

                    <p className="text-sm text-grey-60">
                      {item.code}
                    </p>
                  </div>

                  <div className="text-right text-sm">
                    <p className="font-semibold">
                      {item.reviewStatus}
                    </p>

                    <p className="text-grey-60">
                      Organization: {item.status}
                    </p>
                  </div>
                </div>

                {item.reviewNote && (
                  <div className="rounded-lg bg-grey-5 p-3">
                    <p className="text-xs font-semibold text-grey-60">
                      Previous decision evidence
                    </p>

                    <p className="mt-1 whitespace-pre-wrap break-words text-sm">
                      {item.reviewNote}
                    </p>
                  </div>
                )}

                <label className="block text-sm font-medium">
                  Decision evidence / reason (8-1000 characters)

                  <textarea
                    className="mt-2 w-full rounded-lg border border-grey-20 p-3"
                    rows={3}
                    maxLength={1000}
                    value={reason}
                    disabled={working}
                    onChange={(event) =>
                      setReasons((current) => ({
                        ...current,
                        [item.id]: event.target.value,
                      }))
                    }
                  />
                </label>

                <div className="flex flex-wrap gap-3">
                  <button
                    type="button"
                    className="rounded-lg bg-secondary px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
                    disabled={
                      working ||
                      !loaded ||
                      item.status !== "active" ||
                      item.reviewStatus === "APPROVED" ||
                      !validReason(reason)
                    }
                    onClick={() => void decide(item, true)}
                  >
                    Approve institution
                  </button>

                  <button
                    type="button"
                    className="rounded-lg border border-grey-30 px-4 py-2 text-sm font-semibold disabled:opacity-50"
                    disabled={
                      working ||
                      !loaded ||
                      item.reviewStatus !== "APPROVED" ||
                      !validReason(reason)
                    }
                    onClick={() => void decide(item, false)}
                  >
                    Revoke approval
                  </button>
                </div>

                <p className="text-xs leading-5 text-grey-60">
                  The backend verifies representative eligibility
                  and independent authorization before approval.
                </p>
              </section>
            );
          })}
        </div>
      )}
    </main>
  );
}