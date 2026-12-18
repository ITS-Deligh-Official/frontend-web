import type {
  Page,
  Metric,
} from "./workspace.service";

const ROOT = "/api/backend/v1/recruiter";

export const STAGES = [
  "applied",
  "screening",
  "interview",
  "offered",
  "hired",
  "rejected",
] as const;

export type Stage = (typeof STAGES)[number];

export type Job = {
  id: string;
  title: string;
  description: string;
  location: string;
  openings: number;
  status: string;
  application_count: number;
};

export type JobInput = {
  title: string;
  description: string;
  location: string;
  openings: number;
};

export type Application = {
  id: string;
  student_name: string;
  job_title: string;
  status: Stage;
  applied_at: string | null;
  updated_at: string | null;
};

export type RecruitmentReport = {
  summary: Metric[];
  pipelineByStage: {
    stage: string;
    count: number;
  }[];
  applicationsByMonth: {
    month: string;
    applications: number;
  }[];
};

function record(value: unknown): Record<string, unknown> {
  if (
    !value ||
    typeof value !== "object" ||
    Array.isArray(value)
  ) {
    throw new Error("Invalid recruitment service response.");
  }

  return value as Record<string, unknown>;
}

function text(value: unknown): string {
  if (typeof value !== "string") {
    throw new Error("Invalid recruitment record.");
  }

  return value;
}

function nullableText(value: unknown): string {
  return value == null ? "" : text(value);
}

function count(value: unknown): number {
  if (
    typeof value !== "number" ||
    !Number.isSafeInteger(value) ||
    value < 0
  ) {
    throw new Error("Invalid recruitment count.");
  }

  return value;
}

function uuid(value: unknown): string {
  const result = text(value);

  if (
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(result)
  ) {
    throw new Error("Invalid recruitment record identifier.");
  }

  return result;
}

function stage(value: unknown): Stage {
  if (
    typeof value !== "string" ||
    !STAGES.some((item) => item === value)
  ) {
    throw new Error("Unsupported recruitment stage.");
  }

  return value as Stage;
}

function array<T>(
  value: unknown,
  parse: (item: unknown) => T,
): T[] {
  if (!Array.isArray(value)) {
    throw new Error("Invalid recruitment record list.");
  }

  return value.map(parse);
}

function parseJob(value: unknown): Job {
  const row = record(value);
  const openings = count(row.openings);

  if (openings < 1) {
    throw new Error("Invalid job openings count.");
  }

  return {
    id: uuid(row.id),
    title: text(row.title),
    description: nullableText(row.description),
    location: nullableText(row.location),
    openings,
    status: text(row.status),
    application_count: count(row.application_count),
  };
}

function parseApplication(value: unknown): Application {
  const row = record(value);

  return {
    id: uuid(row.id),
    student_name: text(row.student_name),
    job_title: text(row.job_title),
    status: stage(row.status),
    applied_at: typeof row.applied_at === "string"
      ? row.applied_at
      : null,
    updated_at: typeof row.updated_at === "string"
      ? row.updated_at
      : null,
  };
}

function parsePage<T>(
  value: unknown,
  parse: (item: unknown) => T,
  expectedPage: number,
): Page<T> {
  const row = record(value);

  const result = {
    items: array(row.items, parse),
    page: count(row.page),
    size: count(row.size),
    totalItems: count(row.totalItems),
    totalPages: count(row.totalPages),
  };

  if (
    result.page !== expectedPage ||
    result.size < 1 ||
    result.size > 100 ||
    result.items.length > result.size
  ) {
    throw new Error("Invalid pagination response.");
  }

  return result;
}

async function request(
  path: string,
  method = "GET",
  body?: unknown,
  signal?: AbortSignal,
  csv = false,
): Promise<unknown> {
  const controller = new AbortController();
  const abort = () => controller.abort();

  if (signal?.aborted) abort();

  signal?.addEventListener("abort", abort, { once: true });

  const timeout = setTimeout(abort, 60000);

  try {
    const response = await fetch(`${ROOT}${path}`, {
      method,
      credentials: "same-origin",
      cache: "no-store",
      signal: controller.signal,
      headers: {
        Accept: csv ? "text/csv" : "application/json",
        ...(body === undefined
          ? {}
          : { "Content-Type": "application/json" }),
      },
      ...(body === undefined
        ? {}
        : { body: JSON.stringify(body) }),
    });

    if (response.status === 401) {
      throw new Error("Your session expired. Sign in again.");
    }

    if (response.status === 403) {
      throw new Error("This operation is not authorized.");
    }

    if (csv && response.ok) {
      const contentType =
        response.headers.get("content-type") ?? "";

      if (!contentType.toLowerCase().includes("text/csv")) {
        throw new Error("Invalid report download response.");
      }

      return await response.text();
    }

    const raw: unknown = await response.json().catch(() => null);
    const envelope = record(raw);

    if (!response.ok || envelope.success !== true) {
      throw new Error(
        typeof envelope.message === "string"
          ? envelope.message
          : `Request failed (${response.status}).`,
      );
    }

    return envelope.data;
  } catch (err) {
    if (controller.signal.aborted) {
      throw new Error(
        "Request interrupted or timed out. Refresh to verify the current state.",
      );
    }

    throw err;
  } finally {
    clearTimeout(timeout);
    signal?.removeEventListener("abort", abort);
  }
}

export function validateJob(input: JobInput): JobInput {
  const result = {
    title: input.title.trim(),
    description: input.description.trim(),
    location: input.location.trim(),
    openings: input.openings,
  };

  if (!result.title || result.title.length > 120) {
    throw new Error("Job title must contain 1-120 characters.");
  }

  if (result.description.length > 4000) {
    throw new Error("Description cannot exceed 4000 characters.");
  }

  if (result.location.length > 120) {
    throw new Error("Location cannot exceed 120 characters.");
  }

  if (
    !Number.isSafeInteger(result.openings) ||
    result.openings < 1 ||
    result.openings > 10000
  ) {
    throw new Error("Openings must be a whole number from 1 to 10000.");
  }

  return result;
}

export function nextStages(current: Stage): Stage[] {
  switch (current) {
    case "applied":
      return ["screening", "rejected"];

    case "screening":
      return ["interview", "rejected"];

    case "interview":
      return ["offered", "rejected"];

    case "offered":
      return ["hired", "rejected"];

    default:
      return [];
  }
}

export const recruiterOperations = {
  async jobs(
    page: number,
    signal?: AbortSignal,
  ): Promise<Page<Job>> {
    const result = await request(
      `/jobs?page=${count(page)}&size=20`,
      "GET",
      undefined,
      signal,
    );

    return parsePage(result, parseJob, page);
  },

  async saveJob(
    input: JobInput,
    existingId?: string,
  ): Promise<Job> {
    const validated = validateJob(input);

    const result = parseJob(
      existingId
        ? await request(
            `/jobs/${uuid(existingId)}`,
            "PUT",
            validated,
          )
        : await request(
            "/jobs",
            "POST",
            { ...validated, status: "open" },
          ),
    );

    if (
      (existingId && result.id !== existingId) ||
      result.title !== validated.title ||
      result.openings !== validated.openings ||
      result.description !== validated.description ||
      result.location !== validated.location
    ) {
      throw new Error(
        "Unexpected saved job response. Refresh before retrying.",
      );
    }

    return result;
  },

  async pipeline(
    page: number,
    signal?: AbortSignal,
  ): Promise<Page<Application>> {
    return parsePage(
      await request(
        `/pipeline?page=${count(page)}&size=20`,
        "GET",
        undefined,
        signal,
      ),
      parseApplication,
      page,
    );
  },

  async changeStage(
    application: Application,
    next: Stage,
  ): Promise<void> {
    if (!nextStages(application.status).includes(next)) {
      throw new Error("This stage transition is unavailable.");
    }

    const result = record(
      await request(
        `/pipeline/${uuid(application.id)}`,
        "PATCH",
        {
          status: next,
          expectedStatus: application.status,
        },
      ),
    );

    if (
      result.id !== application.id ||
      result.status !== next
    ) {
      throw new Error(
        "Unexpected application response. Refresh to verify the current stage.",
      );
    }
  },

  async reports(
    signal?: AbortSignal,
  ): Promise<RecruitmentReport> {
    const row = record(
      await request("/reports", "GET", undefined, signal),
    );

    return {
      summary: array(row.summary, (value) => {
        const metric = record(value);

        return {
          id: text(metric.id),
          label: text(metric.label),
          value: count(metric.value),
          helperText: text(metric.helperText),
        };
      }),

      pipelineByStage: array(
        row.pipelineByStage,
        (value) => {
          const item = record(value);

          return {
            stage: stage(item.stage),
            count: count(item.count),
          };
        },
      ),

      applicationsByMonth: array(
        row.applicationsByMonth,
        (value) => {
          const item = record(value);
          const month = text(item.month);

          if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) {
            throw new Error("Invalid report month.");
          }

          return {
            month,
            applications: count(item.applications),
          };
        },
      ),
    };
  },

  async exportReport(): Promise<string> {
    const result = await request(
      "/reports/export",
      "POST",
      {},
      undefined,
      true,
    );

    if (typeof result !== "string") {
      throw new Error("Invalid CSV report.");
    }

    const csv = result.trim().replace(/\r\n/g, "\n");

    if (
      !/^metric,value\njobs,\d+\napplications,\d+\ninterviews,\d+\nhired,\d+$/.test(csv)
    ) {
      throw new Error("Unexpected report export format.");
    }

    return csv + "\n";
  },
};