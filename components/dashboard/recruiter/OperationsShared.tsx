"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Page } from "@/services/recruiter/workspace.service";
import { secondaryButton } from "./RecruiterData";

export function errorMessage(error: unknown): string {
  return error instanceof Error
    ? error.message
    : "Recruitment request failed.";
}

export function useResource<T>(
  loader: (signal: AbortSignal) => Promise<T>,
) {
  const [data, setData] = useState<T | null>(null);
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
      const result = await loader(controller.signal);

      if (!controller.signal.aborted) {
        setData(result);
      }
    } catch (err) {
      if (!controller.signal.aborted) {
        setError(errorMessage(err));
      }
    } finally {
      if (!controller.signal.aborted) {
        setLoading(false);
      }
    }
  }, [loader]);

  useEffect(() => {
    void refresh();

    return () => active.current?.abort();
  }, [refresh]);

  function invalidate() {
    active.current?.abort();
    setData(null);
    setLoading(false);
  }

  return {
    data,
    loading,
    error,
    refresh,
    invalidate,
  };
}

export function Pagination<T>({
  data,
  disabled,
  onChange,
}: {
  data: Page<T>;
  disabled: boolean;
  onChange: (page: number) => void;
}) {
  return (
    <footer className="flex flex-wrap items-center justify-between gap-3">
      <button
        type="button"
        className={secondaryButton}
        disabled={disabled || data.page === 0}
        onClick={() => onChange(data.page - 1)}
      >
        Previous
      </button>

      <p className="text-sm text-grey-60">
        {data.totalItems} records
        {" - "}
        {data.totalPages
          ? `Page ${data.page + 1} of ${data.totalPages}`
          : "No pages"}
      </p>

      <button
        type="button"
        className={secondaryButton}
        disabled={
          disabled ||
          data.page + 1 >= data.totalPages
        }
        onClick={() => onChange(data.page + 1)}
      >
        Next
      </button>
    </footer>
  );
}

export function Messages({
  error,
  notice,
}: {
  error?: string;
  notice?: string;
}) {
  return (
    <>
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
    </>
  );
}

export const fieldClass =
  "mt-2 w-full rounded-lg border border-grey-30 bg-white p-3 text-sm text-primary";