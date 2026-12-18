"use client";

import {
  useCallback,
  useRef,
  useState,
} from "react";

import {
  recruiterOperations,
} from "@/services/recruiter/operations.service";

import {
  primaryButton,
  secondaryButton,
} from "@/components/dashboard/recruiter/RecruiterData";

import {
  useResource,
  Messages,
  errorMessage,
} from "@/components/dashboard/recruiter/OperationsShared";

export default function RecruiterReportsPage() {
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const exportLock = useRef(false);

  const loader = useCallback(
    (signal: AbortSignal) =>
      recruiterOperations.reports(signal),
    [],
  );

  const resource = useResource(loader);

  async function download() {
    if (
      exportLock.current ||
      resource.loading ||
      !resource.data
    ) return;

    exportLock.current = true;

    setExporting(true);
    setError("");
    setNotice("");

    try {
      const csv = await recruiterOperations.exportReport();

      const blob = new Blob(
        [csv],
        { type: "text/csv;charset=utf-8" },
      );

      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");

      try {
        anchor.href = url;

        anchor.download =
          `deligh-campus-recruitment-${new Date()
            .toISOString()
            .slice(0, 10)}.csv`;

        document.body.appendChild(anchor);
        anchor.click();

        setNotice("Report export prepared.");
      } finally {
        anchor.remove();

        window.setTimeout(
          () => URL.revokeObjectURL(url),
          1000,
        );
      }
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      exportLock.current = false;
      setExporting(false);
    }
  }

  const maximumMonthly = Math.max(
    1,
    ...(resource.data?.applicationsByMonth ?? [])
      .map((item) => item.applications),
  );

  const maximumStage = Math.max(
    1,
    ...(resource.data?.pipelineByStage ?? [])
      .map((item) => item.count),
  );

  return (
    <main className="space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-bold text-primary">
            Recruitment Reports
          </h1>

          <p className="mt-2 text-sm text-grey-60">
            Aggregate recruitment metrics for your own job openings.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            className={secondaryButton}
            disabled={resource.loading || exporting}
            onClick={() => {
              setError("");
              setNotice("");
              void resource.refresh();
            }}
          >
            Refresh
          </button>

          <button
            type="button"
            className={primaryButton}
            disabled={
              resource.loading ||
              exporting ||
              !resource.data
            }
            onClick={() => void download()}
          >
            {exporting ? "Preparing..." : "Export CSV"}
          </button>
        </div>
      </header>

      <Messages
        error={error || resource.error}
        notice={notice}
      />

      {resource.loading ? (
        <p role="status" className="text-sm text-grey-60">
          Loading recruitment reports...
        </p>
      ) : !resource.data ? (
        <p className="text-sm text-grey-60">
          Recruitment reports are unavailable.
        </p>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {resource.data.summary.map((metric) => (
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

          <div className="grid gap-5 lg:grid-cols-2">
            <section className="space-y-4 rounded-xl border border-grey-20 bg-white p-5">
              <h2 className="text-lg font-semibold text-primary">
                Applications by month
              </h2>

              <p className="text-xs text-grey-60">
                Months returned by the backend reporting period.
              </p>

              {resource.data.applicationsByMonth.length === 0 && (
                <p className="text-sm text-grey-60">
                  No monthly records were returned.
                </p>
              )}

              {resource.data.applicationsByMonth.map((item) => (
                <div key={item.month} className="space-y-2">
                  <div className="flex justify-between text-sm">
                    <span>{item.month}</span>
                    <strong>{item.applications}</strong>
                  </div>

                  <div className="h-3 overflow-hidden rounded-full bg-grey-10">
                    <div
                      className="h-full rounded-full bg-secondary"
                      style={{
                        width: `${item.applications / maximumMonthly * 100}%`,
                      }}
                    />
                  </div>
                </div>
              ))}
            </section>

            <section className="space-y-4 rounded-xl border border-grey-20 bg-white p-5">
              <h2 className="text-lg font-semibold text-primary">
                Applications by stage
              </h2>

              {resource.data.pipelineByStage.length === 0 && (
                <p className="text-sm text-grey-60">
                  No pipeline records were returned.
                </p>
              )}

              {resource.data.pipelineByStage.map((item) => (
                <div key={item.stage} className="space-y-2">
                  <div className="flex justify-between text-sm">
                    <span className="capitalize">{item.stage}</span>
                    <strong>{item.count}</strong>
                  </div>

                  <div className="h-3 overflow-hidden rounded-full bg-grey-10">
                    <div
                      className="h-full rounded-full bg-secondary"
                      style={{
                        width: `${item.count / maximumStage * 100}%`,
                      }}
                    />
                  </div>
                </div>
              ))}
            </section>
          </div>

          <p className="text-xs text-grey-60">
            CSV export contains aggregate jobs, applications,
            interviews and hiring counts only.
          </p>
        </>
      )}
    </main>
  );
}