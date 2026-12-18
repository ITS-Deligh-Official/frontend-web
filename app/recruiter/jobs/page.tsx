"use client";

import {
  useCallback,
  useRef,
  useState,
} from "react";

import type { FormEvent } from "react";

import {
  recruiterOperations,
  validateJob,
  type Job,
  type JobInput,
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

const EMPTY: JobInput = {
  title: "",
  description: "",
  location: "",
  openings: 1,
};

export default function RecruiterJobsPage() {
  const [page, setPage] = useState(0);

  const [editor, setEditor] =
    useState<"create" | Job | null>(null);

  const [draft, setDraft] = useState<JobInput>(EMPTY);
  const [working, setWorking] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const lock = useRef(false);

  const loader = useCallback(
    (signal: AbortSignal) =>
      recruiterOperations.jobs(page, signal),
    [page],
  );

  const resource = useResource(loader);

  const busy = resource.loading || working;

  function openEditor(job?: Job) {
    if (busy || !resource.data) return;

    setError("");
    setNotice("");

    setEditor(job ?? "create");

    setDraft(
      job
        ? {
            title: job.title,
            description: job.description,
            location: job.location,
            openings: job.openings,
          }
        : { ...EMPTY },
    );
  }

  function cancel() {
    if (working) return;

    if (!window.confirm("Discard the current job form?")) return;

    setEditor(null);
    setError("");
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (
      lock.current ||
      !resource.data ||
      resource.loading ||
      !editor
    ) return;

    let input: JobInput;

    try {
      input = validateJob(draft);
    } catch (err) {
      setError(errorMessage(err));
      return;
    }

    const id = editor === "create"
      ? undefined
      : editor.id;

    if (
      !window.confirm(
        id
          ? "Save changes to this job?"
          : "Create this job as an open vacancy?",
      )
    ) return;

    lock.current = true;
    setWorking(true);
    setError("");
    setNotice("");

    try {
      const saved = await recruiterOperations.saveJob(input, id);

      setNotice(
        `${saved.title}: ${id ? "updated" : "created"}.`,
      );

      setEditor(null);
      setDraft({ ...EMPTY });

      if (page !== 0) {
        setPage(0);
      } else {
        await resource.refresh();
      }
    } catch (err) {
      resource.invalidate();

      setEditor(null);
      setDraft({ ...EMPTY });

      setError(
        `${errorMessage(err)} Refresh the job list before retrying.`,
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
            Job Management
          </h1>

          <p className="mt-2 text-sm text-grey-60">
            Create and manage vacancies owned by your recruiter account.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            className={secondaryButton}
            disabled={busy || editor !== null}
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
              busy ||
              !resource.data ||
              editor !== null
            }
            onClick={() => openEditor()}
          >
            Create job
          </button>
        </div>
      </header>

      <Messages
        error={error || resource.error}
        notice={notice}
      />

      {editor && (
        <form
          onSubmit={(event) => void save(event)}
          className="space-y-4 rounded-xl border border-grey-20 bg-white p-5"
        >
          <h2 className="text-lg font-semibold text-primary">
            {editor === "create" ? "Create job" : "Edit job"}
          </h2>

          <label className="block text-sm font-medium">
            Job title
            <input
              required
              maxLength={120}
              value={draft.title}
              disabled={busy}
              className={fieldClass}
              onChange={(event) =>
                setDraft((current) => ({
                  ...current,
                  title: event.target.value,
                }))
              }
            />
          </label>

          <label className="block text-sm font-medium">
            Job description
            <textarea
              rows={6}
              maxLength={4000}
              value={draft.description}
              disabled={busy}
              className={fieldClass}
              onChange={(event) =>
                setDraft((current) => ({
                  ...current,
                  description: event.target.value,
                }))
              }
            />
          </label>

          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block text-sm font-medium">
              Location
              <input
                maxLength={120}
                value={draft.location}
                disabled={busy}
                className={fieldClass}
                onChange={(event) =>
                  setDraft((current) => ({
                    ...current,
                    location: event.target.value,
                  }))
                }
              />
            </label>

            <label className="block text-sm font-medium">
              Number of openings
              <input
                type="number"
                required
                min={1}
                max={10000}
                step={1}
                value={draft.openings || ""}
                disabled={busy}
                className={fieldClass}
                onChange={(event) =>
                  setDraft((current) => ({
                    ...current,
                    openings: Number(event.target.value),
                  }))
                }
              />
            </label>
          </div>

          <p className="text-sm text-grey-60">
            Status: {editor === "create" ? "open" : editor.status}
          </p>

          <p className="text-xs text-grey-60">
            New jobs are created as open vacancies.
            Editing details preserves the existing job status.
          </p>

          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              disabled={working}
              className={secondaryButton}
              onClick={cancel}
            >
              Cancel
            </button>

            <button
              type="submit"
              disabled={busy || !draft.title.trim()}
              className={primaryButton}
            >
              {working ? "Saving..." : "Save job"}
            </button>
          </div>
        </form>
      )}

      {resource.loading ? (
        <p role="status" className="text-sm text-grey-60">
          Loading recruiter jobs...
        </p>
      ) : !resource.data ? (
        <p className="text-sm text-grey-60">
          Job records are unavailable. Refresh to retry.
        </p>
      ) : (
        <>
          {resource.data.items.length === 0 && (
            <p className="rounded-xl border border-grey-20 bg-white p-6 text-sm text-grey-60">
              No jobs were returned for this page.
            </p>
          )}

          <div className="space-y-4">
            {resource.data.items.map((job) => (
              <article
                key={job.id}
                className="space-y-3 rounded-xl border border-grey-20 bg-white p-5"
              >
                <header className="flex flex-wrap justify-between gap-3">
                  <div>
                    <h2 className="font-semibold text-primary">
                      {job.title}
                    </h2>

                    <p className="mt-1 text-sm text-grey-60">
                      {job.location || "Location not specified"}
                    </p>
                  </div>

                  <button
                    type="button"
                    disabled={busy || editor !== null}
                    className={secondaryButton}
                    onClick={() => openEditor(job)}
                  >
                    Edit
                  </button>
                </header>

                <p className="whitespace-pre-wrap break-words text-sm text-grey-70">
                  {job.description || "No description"}
                </p>

                <div className="grid gap-3 sm:grid-cols-3">
                  {[
                    ["Status", job.status],
                    ["Openings", job.openings],
                    ["Applications", job.application_count],
                  ].map(([label, value]) => (
                    <div key={label} className="rounded-lg bg-grey-5 p-3">
                      <p className="text-xs text-grey-60">{label}</p>
                      <p className="mt-1 font-semibold text-primary">
                        {value}
                      </p>
                    </div>
                  ))}
                </div>
              </article>
            ))}
          </div>

          <Pagination
            data={resource.data}
            disabled={busy || editor !== null}
            onChange={setPage}
          />
        </>
      )}
    </main>
  );
}