"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  institutionCampusService,
  type InstitutionMember,
  type RosterInvitation,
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

function isMember(value: unknown): value is InstitutionMember {
  if (!value || typeof value !== "object") return false;

  const row = value as Partial<InstitutionMember>;

  return (
    typeof row.studentId === "string" &&
    typeof row.studentName === "string" &&
    typeof row.email === "string" &&
    (
      row.status === "ACTIVE" ||
      row.status === "REVOKED"
    )
  );
}

export default function InstitutionDashboardPage() {
  const [roster, setRoster] = useState<InstitutionMember[]>([]);
  const [email, setEmail] = useState("");

  const [issued, setIssued] =
    useState<RosterInvitation | null>(null);

  const [busy, setBusy] = useState(false);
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
    setRoster([]);
    setError("");

    try {
      const result = await institutionCampusService.roster();

      if (
        !Array.isArray(result) ||
        !result.every(isMember)
      ) {
        throw new Error("Invalid institution roster response.");
      }

      if (generation === loadGeneration.current) {
        setRoster(result);
        setLoaded(true);
      }
    } catch (err) {
      if (generation === loadGeneration.current) {
        setIssued(null);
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

  async function invite(
    event: React.FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault();

    if (
      mutationLock.current ||
      !loaded ||
      loading
    ) {
      return;
    }

    const targetEmail = email.trim().toLowerCase();

    if (
      targetEmail.length > 254 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(targetEmail)
    ) {
      setError("Enter a valid verified student email.");
      return;
    }

    mutationLock.current = true;
    setBusy(true);
    setError("");
    setNotice("");
    setIssued(null);

    try {
      const result =
        await institutionCampusService.invite(targetEmail);

      if (
        !result ||
        typeof result.invitationId !== "string" ||
        typeof result.token !== "string" ||
        !result.token.trim() ||
        !Number.isInteger(result.expiresInDays) ||
        result.expiresInDays <= 0
      ) {
        throw new Error("Invalid invitation response.");
      }

      setIssued(result);
      setEmail("");

      setNotice(
        "Invitation generated. Share privately with the intended student.",
      );
    } catch (err) {
      setError(errorMessage(err));

      // Require fresh authorization before another mutation.
      setLoaded(false);
      setRoster([]);
      setIssued(null);
    } finally {
      mutationLock.current = false;
      setBusy(false);
    }
  }

  async function revoke(studentId: string) {
    if (
      mutationLock.current ||
      !loaded ||
      loading ||
      !roster.some(
        (member) =>
          member.studentId === studentId &&
          member.status === "ACTIVE",
      )
    ) {
      return;
    }

    if (
      !window.confirm(
        "Revoke this student's future institutional seat access? Existing learning records remain.",
      )
    ) {
      return;
    }

    mutationLock.current = true;
    setBusy(true);
    setError("");
    setNotice("");
    setIssued(null);

    try {
      const result =
        await institutionCampusService.revoke(studentId);

      if (
        !result ||
        result.studentId !== studentId ||
        result.status !== "REVOKED"
      ) {
        throw new Error(
          "Unexpected revocation response. Refresh to verify access.",
        );
      }

      setNotice("Roster access revoked.");

      await refresh();
    } catch (err) {
      setLoaded(false);
      setRoster([]);
      setError(errorMessage(err));
    } finally {
      mutationLock.current = false;
      setBusy(false);
    }
  }

  const activeCount = roster.filter(
    (member) => member.status === "ACTIVE",
  ).length;

  return (
    <main className="space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-bold text-primary">
            Institution workspace
          </h1>

          <p className="mt-2 max-w-3xl text-sm leading-6 text-grey-60">
            Manage verified student memberships and institutional
            learning access. Only authorized representatives of
            independently approved institutions can perform
            these operations.
          </p>
        </div>

        <button
          type="button"
          disabled={busy || loading}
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

      {loading ? (
        <p role="status" className="text-sm text-grey-60">
          Checking institution access...
        </p>
      ) : !loaded ? (
        <section className="rounded-xl border border-grey-20 bg-white p-5">
          <h2 className="text-lg font-semibold">
            Institution access unavailable
          </h2>

          <p className="mt-2 text-sm leading-6 text-grey-60">
            Your institution must be active and independently approved,
            and your account must have the required permissions.
            Contact the platform administrator if access has not
            been enabled. Refresh to check the current state.
          </p>
        </section>
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-3">
            {[
              ["Roster records returned", roster.length],
              ["Active memberships shown", activeCount],
              ["Revoked membership history", "Not loaded"],
            ].map(([label, count]) => (
              <section key={label} className="rounded-xl border border-grey-20 bg-white p-4">
                <p className="text-sm text-grey-60">{label}</p>
                <p className="mt-2 text-2xl font-bold text-primary">
                  {count}
                </p>
              </section>
            ))}
          </div>

          <section className="rounded-xl border border-grey-20 bg-white p-5">
            <h2 className="text-xl font-semibold">
              Invite an existing student
            </h2>

            <form
              className="mt-4 flex flex-wrap gap-3"
              onSubmit={(event) => void invite(event)}
            >
              <label className="min-w-60 flex-1 text-sm font-medium">
                Student verified email

                <input
                  className="mt-1 w-full rounded-lg border border-grey-20 p-2"
                  type="email"
                  autoComplete="off"
                  required
                  maxLength={254}
                  value={email}
                  disabled={busy}
                  onChange={(event) => setEmail(event.target.value)}
                />
              </label>

              <button
                type="submit"
                disabled={busy || !email.trim()}
                className="self-end rounded-lg bg-secondary px-5 py-2 text-sm font-semibold text-white disabled:opacity-50"
              >
                Generate invitation
              </button>
            </form>

            {issued && (
              <div className="mt-4 space-y-3 rounded-lg border border-grey-20 bg-grey-10 p-3">
                <p className="text-sm font-semibold">
                  Private single-use invitation
                </p>

                <code className="block select-all break-all rounded bg-white p-2 text-xs">
                  {issued.token}
                </code>

                <p className="text-xs leading-5 text-grey-60">
                  Expires in {issued.expiresInDays} days.
                  Share only with the intended student.
                  Do not post publicly or include in URL analytics.
                </p>

                <button
                  type="button"
                  className="rounded-lg border border-grey-30 px-4 py-2 text-xs"
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(issued.token);
                      setNotice("Invitation copied to clipboard.");
                    } catch {
                      setError("Clipboard unavailable. Copy the displayed token manually.");
                    }
                  }}
                >
                  Copy token
                </button>

                <button
                  type="button"
                  className="ml-2 rounded-lg border border-grey-30 px-4 py-2 text-xs"
                  onClick={() => setIssued(null)}
                >
                  Hide token
                </button>
              </div>
            )}
          </section>

          <section className="rounded-xl border border-grey-20 bg-white p-5">
            <h2 className="text-xl font-semibold">
              Active student roster
            </h2>

            {roster.length === 0 ? (
              <p className="mt-3 text-sm text-grey-60">
                No active student memberships were returned.
              </p>
            ) : (
              <ul className="mt-3 divide-y divide-grey-20">
                {roster.map((member) => (
                  <li
                    key={member.studentId}
                    className="flex flex-wrap items-center justify-between gap-3 py-3"
                  >
                    <div>
                      <p className="font-semibold">
                        {member.studentName}
                      </p>

                      <p className="break-all text-sm text-grey-60">
                        {member.email} - {member.status}
                      </p>
                    </div>

                    {member.status === "ACTIVE" && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void revoke(member.studentId)}
                        className="rounded-lg border border-grey-30 px-3 py-2 text-sm disabled:opacity-50"
                      >
                        Revoke access
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}
    </main>
  );
}