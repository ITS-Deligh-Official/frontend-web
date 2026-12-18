"use client";

import Link from "next/link";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";

import {
  recruiterWorkspaceService,
  type DashboardData,
} from "@/services/recruiter/workspace.service";

import {
  CandidateDetails,
  CandidateVerification,
  secondaryButton,
} from "@/components/dashboard/recruiter/RecruiterData";

export default function RecruiterDashboardPage() {
  const [data, setData] =
    useState<DashboardData | null>(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const active = useRef<AbortController | null>(null);

  const refresh = useCallback(async () => {
    active.current?.abort();

    const controller = new AbortController();
    active.current = controller;

    setData(null);
    setLoading(true);
    setError("");

    try {
      const result =
        await recruiterWorkspaceService.dashboard(
          controller.signal,
        );

      if (!controller.signal.aborted) {
        setData(result);
      }
    } catch (err) {
      if (!controller.signal.aborted) {
        setError(
          err instanceof Error
            ? err.message
            : "Dashboard unavailable.",
        );
      }
    } finally {
      if (!controller.signal.aborted) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    void refresh();

    function visibilityChanged() {
      if (document.visibilityState === "hidden") {
        active.current?.abort();
        setData(null);
        setLoading(true);
      } else {
        void refresh();
      }
    }

    document.addEventListener(
      "visibilitychange",
      visibilityChanged,
    );

    return () => {
      active.current?.abort();

      document.removeEventListener(
        "visibilitychange",
        visibilityChanged,
      );
    };
  }, [refresh]);

  return (
    <main className="space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-bold text-primary">
            Recruiter Dashboard
          </h1>

          <p className="mt-2 text-sm text-grey-60">
            Manage recruitment activity and discover
            consent-authorized student talent.
          </p>
        </div>

        <button
          type="button"
          className={secondaryButton}
          disabled={loading}
          onClick={() => void refresh()}
        >
          Refresh
        </button>
      </header>

      <div className="flex flex-wrap gap-3">
        <Link
          href="/recruiter/talent"
          className={secondaryButton}
        >
          Browse talent
        </Link>

        <Link
          href="/recruiter/shortlists"
          className={secondaryButton}
        >
          View shortlist
        </Link>

        <Link href="/recruiter/jobs" className={secondaryButton}>
          Manage jobs
        </Link>

        <Link href="/recruiter/pipeline" className={secondaryButton}>
          View pipeline
        </Link>

        <Link href="/recruiter/reports" className={secondaryButton}>
          View reports
        </Link>
      </div>

      {error && (
        <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800">
          {error}
        </p>
      )}

      {loading ? (
        <p role="status" className="text-sm text-grey-60">
          Loading authorized recruitment data...
        </p>
      ) : !data ? (
        <p className="text-sm text-grey-60">
          Dashboard data is unavailable. Refresh to retry.
        </p>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {data.metrics.map((metric) => (
              <section
                key={metric.id}
                className="rounded-xl border border-grey-20 bg-white p-5"
              >
                <p className="text-sm text-grey-60">
                  {metric.label}
                </p>

                <p className="mt-2 text-3xl font-bold text-primary">
                  {metric.value.toLocaleString()}
                </p>

                <p className="mt-2 text-xs text-grey-60">
                  {metric.helperText}
                </p>
              </section>
            ))}
          </div>

          <section className="space-y-4">
            <h2 className="text-xl font-semibold text-primary">
              Discoverable candidates
            </h2>

            <p className="text-xs text-grey-60">
              Only currently discoverable candidates are returned.
              Refresh to check for changes in consent.
            </p>

            {data.recentCandidates.length === 0 ? (
              <p className="rounded-xl border border-grey-20 bg-white p-5 text-sm text-grey-60">
                No discoverable candidates were returned.
              </p>
            ) : (
              data.recentCandidates.map((candidate) => (
                <article
                  key={candidate.id}
                  className="space-y-3 rounded-xl border border-grey-20 bg-white p-5"
                >
                  <h3 className="font-semibold text-primary">
                    {candidate.full_name}
                  </h3>

                  <CandidateVerification candidate={candidate} />
                  <CandidateDetails candidate={candidate} />
                </article>
              ))
            )}
          </section>

          <div className="grid gap-4 lg:grid-cols-2">
            <section className="rounded-xl border border-grey-20 bg-white p-5">
              <h2 className="text-lg font-semibold text-primary">
                Recruitment pipeline
              </h2>

              {data.pipeline.length === 0 ? (
                <p className="mt-3 text-sm text-grey-60">
                  No applications were returned.
                </p>
              ) : (
                <ul className="mt-3 divide-y divide-grey-20">
                  {data.pipeline.map((item) => (
                    <li
                      key={item.stage}
                      className="flex justify-between gap-3 py-3 text-sm"
                    >
                      <span className="capitalize">
                        {item.stage}
                      </span>

                      <strong>{item.count}</strong>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="rounded-xl border border-grey-20 bg-white p-5">
              <h2 className="text-lg font-semibold text-primary">
                Recent jobs
              </h2>

              {data.recentJobs.length === 0 ? (
                <p className="mt-3 text-sm text-grey-60">
                  No jobs were returned.
                </p>
              ) : (
                <ul className="mt-3 divide-y divide-grey-20">
                  {data.recentJobs.map((job) => (
                    <li key={job.id} className="py-3">
                      <p className="font-semibold">
                        {job.title}
                      </p>

                      <p className="mt-1 text-xs text-grey-60">
                        {job.status} - {job.openings} openings -
                        {" "}{job.application_count} applications
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        </>
      )}
    </main>
  );
}