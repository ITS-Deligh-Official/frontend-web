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
  academicMetric,
  type Candidate,
  type ShortlistedCandidate,
  type Page,
} from "@/services/recruiter/workspace.service";

import {
  CandidateDetails,
  CandidateVerification,
  primaryButton,
  secondaryButton,
} from "./RecruiterData";

type TalentPage = Page<Candidate | ShortlistedCandidate>;

export default function TalentWorkspace({
  mode,
}: {
  mode: "talent" | "shortlists";
}) {
  const [data, setData] =
    useState<TalentPage | null>(null);

  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(0);
  const [revision, setRevision] = useState(0);

  const [selected, setSelected] =
    useState<Candidate | null>(null);

  const [notes, setNotes] = useState("");

  const [loading, setLoading] = useState(true);
  const [working, setWorking] = useState(false);

  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const active = useRef<AbortController | null>(null);
  const mutationLock = useRef(false);

  const refresh = useCallback(async () => {
    active.current?.abort();

    const controller = new AbortController();
    active.current = controller;

    setData(null);
    setSelected(null);
    setNotes("");
    setLoading(true);
    setError("");

    try {
      const result =
        mode === "talent"
          ? await recruiterWorkspaceService.talent(
              page,
              query,
              controller.signal,
            )
          : await recruiterWorkspaceService.shortlists(
              page,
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
            : "Recruiter records are unavailable.",
        );
      }
    } finally {
      if (!controller.signal.aborted) {
        setLoading(false);
      }
    }
  }, [mode, page, query]);

  useEffect(() => {
    void refresh();

    return () => active.current?.abort();
  }, [refresh, revision]);

  useEffect(() => {
    function visibilityChanged() {
      if (document.visibilityState === "hidden") {
        active.current?.abort();
        setData(null);
        setSelected(null);
        setNotes("");
        setLoading(true);
      } else if (!mutationLock.current) {
        setRevision((value) => value + 1);
      }
    }

    document.addEventListener(
      "visibilitychange",
      visibilityChanged,
    );

    return () => {
      document.removeEventListener(
        "visibilitychange",
        visibilityChanged,
      );
    };
  }, []);

  function reload() {
    if (mutationLock.current) return;

    setNotice("");
    setRevision((value) => value + 1);
  }

  async function shortlist() {
    if (
      mutationLock.current ||
      mode !== "talent" ||
      loading ||
      !data ||
      !selected ||
      notes.trim().length > 2000
    ) return;

    const target = selected;

    if (
      !data.items.some(
        (item) =>
          "id" in item && item.id === target.id,
      )
    ) {
      setError("Refresh the candidate list before saving.");
      return;
    }

    if (
      !window.confirm(
        `Save shortlist entry for ${target.full_name}? Existing notes for this candidate may be replaced.`,
      )
    ) return;

    mutationLock.current = true;
    setWorking(true);
    setError("");
    setNotice("");

    try {
      await recruiterWorkspaceService.addShortlist(
        target.id,
        notes,
      );

      setSelected(null);
      setNotes("");

      setNotice(
        "Candidate saved to your shortlist.",
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to save the candidate.",
      );
    } finally {
      setData(null);
      setSelected(null);
      setNotes("");
      setLoading(true);

      mutationLock.current = false;
      setWorking(false);

      setRevision((value) => value + 1);
    }
  }

  async function remove(
    candidate: ShortlistedCandidate,
  ) {
    if (
      mutationLock.current ||
      mode !== "shortlists" ||
      loading ||
      !data ||
      !data.items.some(
        (item) =>
          "student_id" in item &&
          item.student_id === candidate.student_id,
      )
    ) return;

    if (
      !window.confirm(
        `Remove ${candidate.full_name} from your shortlist?`,
      )
    ) return;

    mutationLock.current = true;
    setWorking(true);
    setNotice("");
    setError("");

    try {
      await recruiterWorkspaceService.removeShortlist(
        candidate.student_id,
      );

      setNotice("Candidate removed from your shortlist.");

      if (data.items.length === 1 && page > 0) {
        setPage((current) => current - 1);
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to remove the shortlist entry.",
      );
    } finally {
      setData(null);
      setLoading(true);

      mutationLock.current = false;
      setWorking(false);

      setRevision((value) => value + 1);
    }
  }

  const busy = loading || working;

  return (
    <main className="space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-bold text-primary">
            {mode === "talent"
              ? "Talent Directory"
              : "Shortlisted Candidates"}
          </h1>

          <p className="mt-2 max-w-3xl text-sm leading-6 text-grey-60">
            Candidate visibility depends on current student
            consent and backend authorization. Academic
            information is shown only where sharing is enabled.
          </p>
        </div>

        <button
          type="button"
          className={secondaryButton}
          disabled={busy}
          onClick={reload}
        >
          Refresh
        </button>
      </header>

      <Link
        href={
          mode === "talent"
            ? "/recruiter/shortlists"
            : "/recruiter/talent"
        }
        className="inline-block text-sm font-semibold text-secondary hover:underline"
      >
        {mode === "talent"
          ? "View my shortlist"
          : "Browse talent directory"}
      </Link>

      {mode === "talent" && (
        <form
          className="flex flex-wrap gap-3 rounded-xl border border-grey-20 bg-white p-4"
          onSubmit={(event) => {
            event.preventDefault();

            if (mutationLock.current) return;

            setPage(0);
            setQuery(search.trim());
            setNotice("");
            setRevision((value) => value + 1);
          }}
        >
          <label className="min-w-48 flex-1 text-sm font-medium">
            Search by candidate name

            <input
              type="search"
              maxLength={200}
              value={search}
              disabled={busy}
              onChange={(event) => setSearch(event.target.value)}
              className="mt-2 w-full rounded-lg border border-grey-20 p-3"
              placeholder="Enter a candidate name"
            />
          </label>

          <button
            type="submit"
            disabled={busy}
            className={`${primaryButton} self-end`}
          >
            Search
          </button>

          <button
            type="button"
            disabled={busy}
            className={`${secondaryButton} self-end`}
            onClick={() => {
              setSearch("");
              setQuery("");
              setPage(0);
              setRevision((value) => value + 1);
            }}
          >
            Clear
          </button>
        </form>
      )}

      {error && (
        <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800">
          {error}
        </p>
      )}

      {notice && (
        <p role="status" className="rounded-lg border border-grey-20 bg-white p-4 text-sm text-primary">
          {notice}
        </p>
      )}

      {loading ? (
        <p role="status" className="text-sm text-grey-60">
          Loading authorized candidates...
        </p>
      ) : !data ? (
        <p className="text-sm text-grey-60">
          Candidate records are unavailable.
          Refresh before performing another operation.
        </p>
      ) : (
        <>
          <p className="text-sm text-grey-60">
            {data.totalItems.toLocaleString()} visible candidates
            {" - "}
            {data.items.length} shown on this page
          </p>

          {data.items.length === 0 && (
            <section className="rounded-xl border border-grey-20 bg-white p-6 text-sm text-grey-60">
              No currently visible candidates were returned
              for this page.
            </section>
          )}

          <div className="space-y-4">
            {data.items.map((item) => {
              if ("id" in item) {
                return (
                  <article
                    key={item.id}
                    className="space-y-4 rounded-xl border border-grey-20 bg-white p-5"
                  >
                    <header className="flex flex-wrap justify-between gap-3">
                      <div>
                        <h2 className="font-semibold text-primary">
                          {item.full_name}
                        </h2>

                        <p className="mt-1 text-xs text-grey-60">
                          Institution: Not shared
                        </p>

                        <CandidateVerification candidate={item} />
                      </div>

                      <button
                        type="button"
                        className={secondaryButton}
                        disabled={busy}
                        onClick={() => {
                          setSelected(item);
                          setNotes("");
                          setError("");
                        }}
                      >
                        Save to shortlist
                      </button>
                    </header>

                    <CandidateDetails candidate={item} />

                    {selected?.id === item.id && (
                      <form
                        className="space-y-3 rounded-lg border border-grey-20 p-4"
                        onSubmit={(event) => {
                          event.preventDefault();
                          void shortlist();
                        }}
                      >
                        <label className="block text-sm font-medium">
                          Recruiter notes (optional)

                          <textarea
                            value={notes}
                            maxLength={2000}
                            rows={3}
                            disabled={busy}
                            onChange={(event) =>
                              setNotes(event.target.value)
                            }
                            className="mt-2 w-full rounded-lg border border-grey-20 p-3"
                          />
                        </label>

                        <p className="text-xs text-grey-60">
                          Notes replace the existing shortlist
                          notes for this candidate if already saved.
                        </p>

                        <div className="flex gap-3">
                          <button
                            type="button"
                            disabled={working}
                            className={secondaryButton}
                            onClick={() => {
                              setSelected(null);
                              setNotes("");
                            }}
                          >
                            Cancel
                          </button>

                          <button
                            type="submit"
                            className={primaryButton}
                            disabled={busy}
                          >
                            Confirm shortlist
                          </button>
                        </div>
                      </form>
                    )}
                  </article>
                );
              }

              return (
                <article
                  key={item.student_id}
                  className="space-y-4 rounded-xl border border-grey-20 bg-white p-5"
                >
                  <header className="flex flex-wrap justify-between gap-3">
                    <div>
                      <h2 className="font-semibold text-primary">
                        {item.full_name}
                      </h2>

                      <p className="mt-1 text-xs text-grey-60">
                        Institution: Not shared
                      </p>
                    </div>

                    <button
                      type="button"
                      disabled={busy}
                      className={secondaryButton}
                      onClick={() => void remove(item)}
                    >
                      Remove
                    </button>
                  </header>

                  <div className="rounded-lg bg-grey-5 p-3">
                    <p className="text-xs text-grey-60">
                      Assessment readiness
                    </p>

                    <p className="mt-1 font-semibold text-primary">
                      {academicMetric(
                        item.readiness_score,
                        item.share_assessment_scores,
                      )}
                    </p>
                  </div>

                  <div>
                    <p className="text-xs font-semibold text-grey-60">
                      Your shortlist notes
                    </p>

                    <p className="mt-1 whitespace-pre-wrap break-words text-sm">
                      {item.notes || "No notes"}
                    </p>
                  </div>
                </article>
              );
            })}
          </div>

          <footer className="flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              disabled={busy || page === 0}
              className={secondaryButton}
              onClick={() =>
                setPage((current) => Math.max(0, current - 1))
              }
            >
              Previous
            </button>

            <p className="text-sm text-grey-60">
              {data.totalPages === 0
                ? "No pages"
                : `Page ${page + 1} of ${data.totalPages}`}
            </p>

            <button
              type="button"
              disabled={busy || page + 1 >= data.totalPages}
              className={secondaryButton}
              onClick={() =>
                setPage((current) => current + 1)
              }
            >
              Next
            </button>
          </footer>
        </>
      )}
    </main>
  );
}