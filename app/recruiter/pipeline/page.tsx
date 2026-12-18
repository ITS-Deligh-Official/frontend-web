"use client";

import {
  useCallback,
  useRef,
  useState,
} from "react";

import {
  recruiterOperations,
  nextStages,
  STAGES,
  type Application,
  type Stage,
} from "@/services/recruiter/operations.service";

import {
  primaryButton,
  secondaryButton,
} from "@/components/dashboard/recruiter/RecruiterData";

import {
  useResource,
  Pagination,
  Messages,
  errorMessage,
  fieldClass,
} from "@/components/dashboard/recruiter/OperationsShared";

export default function RecruiterPipelinePage() {
  const [page, setPage] = useState(0);

  const [selected, setSelected] =
    useState<Record<string, Stage | "">>({});

  const [working, setWorking] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const lock = useRef(false);

  const loader = useCallback(
    (signal: AbortSignal) =>
      recruiterOperations.pipeline(page, signal),
    [page],
  );

  const resource = useResource(loader);

  const busy = working || resource.loading;

  async function update(application: Application) {
    if (lock.current || busy || !resource.data) return;

    const next = selected[application.id];

    if (
      !next ||
      !nextStages(application.status).includes(next)
    ) {
      setError("Select an available next stage.");
      return;
    }

    if (
      !window.confirm(
        `Move ${application.student_name} from ${application.status} to ${next}?`,
      )
    ) return;

    lock.current = true;

    setWorking(true);
    setError("");
    setNotice("");

    try {
      // Refresh the application page before saving.
      const fresh = await recruiterOperations.pipeline(page);

      const current = fresh.items.find(
        (item) => item.id === application.id,
      );

      if (
        !current ||
        current.status !== application.status ||
        current.updated_at !== application.updated_at
      ) {
        throw new Error(
          "Application state changed. Refresh and review before updating.",
        );
      }

      await recruiterOperations.changeStage(current, next);

      setSelected({});
      setNotice("Recruitment stage updated.");

      await resource.refresh();
    } catch (err) {
      resource.invalidate();
      setSelected({});

      setError(
        `${errorMessage(err)} Refresh before retrying.`,
      );
    } finally {
      lock.current = false;
      setWorking(false);
    }
  }

  return (
    <main className="space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-bold text-primary">
            Recruitment Pipeline
          </h1>

          <p className="mt-2 text-sm text-grey-60">
            Manage applications submitted to your job openings.
          </p>
        </div>

        <button
          type="button"
          disabled={busy}
          className={secondaryButton}
          onClick={() => {
            setSelected({});
            setNotice("");
            setError("");
            void resource.refresh();
          }}
        >
          Refresh
        </button>
      </header>

      <div className="flex flex-wrap gap-2">
        {STAGES.map((stage) => (
          <span
            key={stage}
            className="rounded-full border border-grey-20 bg-white px-3 py-2 text-xs font-semibold capitalize"
          >
            {stage}
          </span>
        ))}
      </div>

      <Messages
        error={error || resource.error}
        notice={notice}
      />

      {resource.loading ? (
        <p role="status" className="text-sm text-grey-60">
          Loading applications...
        </p>
      ) : !resource.data ? (
        <p className="text-sm text-grey-60">
          Application records are unavailable.
        </p>
      ) : (
        <>
          {resource.data.items.length === 0 && (
            <p className="rounded-xl border border-grey-20 bg-white p-6 text-sm text-grey-60">
              No applications were returned for this page.
            </p>
          )}

          <div className="space-y-4">
            {resource.data.items.map((application) => {
              const options = nextStages(application.status);

              return (
                <article
                  key={application.id}
                  className="space-y-4 rounded-xl border border-grey-20 bg-white p-5"
                >
                  <header className="flex flex-wrap justify-between gap-3">
                    <div>
                      <h2 className="font-semibold text-primary">
                        {application.student_name}
                      </h2>

                      <p className="mt-1 text-sm text-grey-60">
                        {application.job_title}
                      </p>
                    </div>

                    <span className="h-fit rounded-lg bg-grey-10 px-3 py-2 text-sm font-semibold capitalize">
                      {application.status}
                    </span>
                  </header>

                  {options.length > 0 ? (
                    <div className="flex flex-wrap items-end gap-3">
                      <label className="min-w-48 flex-1 text-sm font-medium">
                        Next recruitment stage

                        <select
                          className={fieldClass}
                          disabled={busy}
                          value={selected[application.id] ?? ""}
                          onChange={(event) => {
                            const value = event.target.value;

                            if (
                              value !== "" &&
                              !options.some(
                                (item) => item === value,
                              )
                            ) return;

                            setSelected((current) => ({
                              ...current,
                              [application.id]: value as Stage | "",
                            }));
                          }}
                        >
                          <option value="">Select stage</option>

                          {options.map((stage) => (
                            <option key={stage} value={stage}>
                              {stage}
                            </option>
                          ))}
                        </select>
                      </label>

                      <button
                        type="button"
                        className={primaryButton}
                        disabled={
                          busy ||
                          !selected[application.id]
                        }
                        onClick={() => void update(application)}
                      >
                        Update stage
                      </button>
                    </div>
                  ) : (
                    <p className="text-xs text-grey-60">
                      Final recruitment stage.
                    </p>
                  )}
                </article>
              );
            })}
          </div>

          <Pagination
            data={resource.data}
            disabled={busy}
            onChange={(next) => {
              setSelected({});
              setPage(next);
            }}
          />
        </>
      )}
    </main>
  );
}