export type Candidate = {
  id: string;
  full_name: string;
  organization_name: "Not shared";
  readiness_score: number | null;
  progress_percent: number | null;
  assessment_score: number | null;
  verified_status: "verified" | "unverified" | "not_shared";
  share_assessment_scores: boolean;
  share_learning_progress: boolean;
};

export type ShortlistedCandidate = {
  student_id: string;
  full_name: string;
  organization_name: "Not shared";
  readiness_score: number | null;
  share_assessment_scores: boolean;
  notes: string;
  created_at?: string;
};

export type Page<T> = {
  items: T[];
  page: number;
  size: number;
  totalItems: number;
  totalPages: number;
};

export type Metric = {
  id: string;
  label: string;
  value: number;
  helperText: string;
};

export type DashboardData = {
  metrics: Metric[];
  recentCandidates: Candidate[];
  pipeline: {
    stage: string;
    count: number;
  }[];
  recentJobs: {
    id: string;
    title: string;
    openings: number;
    status: string;
    application_count: number;
  }[];
};

const ROOT = "/api/backend/v1/recruiter";

const UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function object(value: unknown): Record<string, unknown> {
  if (
    !value ||
    typeof value !== "object" ||
    Array.isArray(value)
  ) {
    throw new Error("Invalid recruiter service response.");
  }

  return value as Record<string, unknown>;
}

function text(value: unknown): string {
  if (typeof value !== "string") {
    throw new Error("Invalid text in recruiter response.");
  }

  return value;
}

function identifier(value: unknown): string {
  const result = text(value);

  if (!UUID.test(result)) {
    throw new Error("Invalid recruiter record identifier.");
  }

  return result;
}

function flag(value: unknown): boolean {
  if (typeof value !== "boolean") {
    throw new Error("Invalid candidate consent state.");
  }

  return value;
}

function integer(value: unknown): number {
  if (
    typeof value !== "number" ||
    !Number.isSafeInteger(value) ||
    value < 0
  ) {
    throw new Error("Invalid recruiter count.");
  }

  return value;
}

function metricValue(
  value: unknown,
  consent: boolean,
): number | null {
  if (!consent || value === null) return null;

  if (
    typeof value !== "number" ||
    !Number.isFinite(value) ||
    value < 0 ||
    value > 100
  ) {
    throw new Error("Invalid academic metric.");
  }

  return value;
}

function list<T>(
  value: unknown,
  parse: (item: unknown) => T,
): T[] {
  if (!Array.isArray(value)) {
    throw new Error("Invalid recruiter record list.");
  }

  return value.map(parse);
}

function candidate(value: unknown): Candidate {
  const row = object(value);

  const scores = flag(row.share_assessment_scores);
  const progress = flag(row.share_learning_progress);

  let status: Candidate["verified_status"] = "not_shared";

  if (scores) {
    if (
      row.verified_status !== "verified" &&
      row.verified_status !== "unverified"
    ) {
      throw new Error("Invalid assessment verification state.");
    }

    status = row.verified_status;
  }

  return {
    id: identifier(row.id),
    full_name: text(row.full_name),
    organization_name: "Not shared",

    readiness_score:
      metricValue(row.readiness_score, scores),

    progress_percent:
      metricValue(row.progress_percent, progress),

    assessment_score:
      metricValue(row.assessment_score, scores),

    verified_status: status,
    share_assessment_scores: scores,
    share_learning_progress: progress,
  };
}

function shortlisted(
  value: unknown,
): ShortlistedCandidate {
  const row = object(value);

  const scores = flag(row.share_assessment_scores);

  return {
    student_id: identifier(row.student_id),
    full_name: text(row.full_name),
    organization_name: "Not shared",

    readiness_score:
      metricValue(row.readiness_score, scores),

    share_assessment_scores: scores,

    notes: typeof row.notes === "string"
      ? row.notes
      : "",

    created_at:
      typeof row.created_at === "string"
        ? row.created_at
        : undefined,
  };
}

function pageResult<T>(
  value: unknown,
  parse: (item: unknown) => T,
  expectedPage: number,
): Page<T> {
  const row = object(value);

  const result = {
    items: list(row.items, parse),
    page: integer(row.page),
    size: integer(row.size),
    totalItems: integer(row.totalItems),
    totalPages: integer(row.totalPages),
  };

  if (
    result.page !== expectedPage ||
    result.size < 1 ||
    result.size > 100 ||
    result.items.length > result.size
  ) {
    throw new Error("Invalid recruiter pagination state.");
  }

  return result;
}

async function request(
  path: string,
  method = "GET",
  body?: unknown,
  externalSignal?: AbortSignal,
): Promise<unknown> {
  const controller = new AbortController();

  const cancel = () => controller.abort();

  if (externalSignal?.aborted) controller.abort();

  externalSignal?.addEventListener(
    "abort",
    cancel,
    { once: true },
  );

  const timeout = setTimeout(cancel, 60000);

  try {
    const response = await fetch(`${ROOT}${path}`, {
      method,
      credentials: "same-origin",
      cache: "no-store",
      signal: controller.signal,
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

    const raw: unknown = await response
      .json()
      .catch(() => null);

    if (response.status === 401) {
      throw new Error(
        "Your session expired. Please sign in again.",
      );
    }

    if (response.status === 403) {
      throw new Error(
        "You do not have permission to perform this operation.",
      );
    }

    const envelope = object(raw);

    if (!response.ok || envelope.success !== true) {
      throw new Error(
        typeof envelope.message === "string"
          ? envelope.message
          : `Recruiter request failed (${response.status}).`,
      );
    }

    return envelope.data;
  } catch (error) {
    if (controller.signal.aborted) {
      throw new Error(
        "Request interrupted or timed out. Refresh to verify the current state.",
      );
    }

    throw error;
  } finally {
    clearTimeout(timeout);

    externalSignal?.removeEventListener(
      "abort",
      cancel,
    );
  }
}

export const recruiterWorkspaceService = {
  async dashboard(
    signal?: AbortSignal,
  ): Promise<DashboardData> {
    const result = object(
      await request(
        "/dashboard",
        "GET",
        undefined,
        signal,
      ),
    );

    return {
      metrics: list(result.metrics, (item) => {
        const row = object(item);

        return {
          id: text(row.id),
          label: text(row.label),
          value: integer(row.value),
          helperText: text(row.helperText),
        };
      }),

      recentCandidates:
        list(result.recentCandidates, candidate),

      pipeline: list(result.pipeline, (item) => {
        const row = object(item);

        return {
          stage: text(row.stage),
          count: integer(row.count),
        };
      }),

      recentJobs: list(result.recentJobs, (item) => {
        const row = object(item);

        return {
          id: identifier(row.id),
          title: text(row.title),
          openings: integer(row.openings),
          status: text(row.status),
          application_count:
            integer(row.application_count),
        };
      }),
    };
  },

  async talent(
    page: number,
    search: string,
    signal?: AbortSignal,
  ): Promise<Page<Candidate>> {
    const query = new URLSearchParams({
      page: String(integer(page)),
      size: "20",
      search: search.trim().slice(0, 200),
    });

    return pageResult(
      await request(
        `/talent?${query}`,
        "GET",
        undefined,
        signal,
      ),
      candidate,
      page,
    );
  },

  async shortlists(
    page: number,
    signal?: AbortSignal,
  ): Promise<Page<ShortlistedCandidate>> {
    const query = new URLSearchParams({
      page: String(integer(page)),
      size: "20",
    });

    return pageResult(
      await request(
        `/shortlists?${query}`,
        "GET",
        undefined,
        signal,
      ),
      shortlisted,
      page,
    );
  },

  async addShortlist(
    studentId: string,
    notes: string,
  ): Promise<void> {
    const id = identifier(studentId);

    if (notes.trim().length > 2000) {
      throw new Error("Notes cannot exceed 2000 characters.");
    }

    const row = object(
      await request("/shortlists", "POST", {
        studentId: id,
        notes: notes.trim(),
      }),
    );

    if (
      row.studentId !== id ||
      row.shortlisted !== true
    ) {
      throw new Error(
        "Unexpected shortlist response. Refresh before retrying.",
      );
    }
  },

  async removeShortlist(
    studentId: string,
  ): Promise<void> {
    const id = identifier(studentId);

    await request(
      `/shortlists/${encodeURIComponent(id)}`,
      "DELETE",
    );
  },
};

export function academicMetric(
  value: number | null,
  consent: boolean,
  suffix = "",
): string {
  if (!consent) return "Not shared";

  if (value === null) {
    return "No eligible result";
  }

  return `${value.toLocaleString(undefined, {
    maximumFractionDigits: 1,
  })}${suffix}`;
}