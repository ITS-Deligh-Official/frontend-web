export type WorkspaceRole =
  | "admin"
  | "institution"
  | "trainer"
  | "student"
  | "recruiter";

export type AccountProfile = {
  id: string;
  fullName: string;
  email: string;
  mobile: string | null;
  roleTitle: string | null;
  about: string | null;
  emailVerified: boolean;
  profileComplete: boolean;
  roles: string[];
};

export type WorkspaceNotification = {
  id: string;
  title: string;
  body: string;
  read: boolean;
  createdAt: string | null;
};

const ROOT = "/api/backend/v1";

const ROLES = new Set([
  "super_admin",
  "admin",
  "institution",
  "trainer",
  "student",
  "recruiter",
]);

function record(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new Error("Invalid account service response.");
  }

  return value as Record<string, unknown>;
}

function text(value: unknown): string {
  if (typeof value !== "string") {
    throw new Error("Invalid account record.");
  }

  return value;
}

function optionalText(value: unknown): string | null {
  return value == null ? null : text(value);
}

function flag(value: unknown): boolean {
  if (typeof value !== "boolean") {
    throw new Error("Invalid account status.");
  }

  return value;
}

function uuid(value: unknown): string {
  const result = text(value);

  if (
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(result)
  ) {
    throw new Error("Invalid account identifier.");
  }

  return result;
}

async function request(
  path: string,
  signal?: AbortSignal,
  method: "GET" | "PUT" | "POST" | "PATCH" | "DELETE" = "GET",
  body?: Record<string, unknown>,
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
      redirect: "error",
      ...(body === undefined
        ? {}
        : { body: JSON.stringify(body) }),
      cache: "no-store",
      signal: controller.signal,
      headers: {
        Accept: "application/json",
        ...(body === undefined
          ? {}
          : { "Content-Type": "application/json" }),
      },
    });

    if (response.status === 401) {
      throw new Error("Your session expired. Sign in again.");
    }

    if (response.status === 403) {
      throw new Error(
        "Your account does not have access to this resource.",
      );
    }

    const raw: unknown = await response.json().catch(() => null);
    const envelope = record(raw);

    if (!response.ok || envelope.success !== true) {
      throw new Error(
        typeof envelope.message === "string"
          ? envelope.message
          : `Account request failed (${response.status}).`,
      );
    }

    return envelope.data;
  } catch (error) {
    if (controller.signal.aborted) {
      throw new Error("Request interrupted or timed out.");
    }

    throw error;
  } finally {
    clearTimeout(timeout);
    signal?.removeEventListener("abort", abort);
  }
}

function decodeProfile(raw: unknown): AccountProfile {
    const row = record(raw);


    if (
      !Array.isArray(row.roles) ||
      row.roles.length === 0
    ) {
      throw new Error("Account roles are unavailable.");
    }

    const roles = row.roles.map((value: unknown) => {
      const role = text(value).trim().toLowerCase();

      if (!ROLES.has(role)) {
        throw new Error("Unsupported account role.");
      }

      return role;
    });

    return {
      id: uuid(row.id),
      fullName: text(row.fullName),
      email: text(row.email),
      mobile: optionalText(row.mobile),
      roleTitle: optionalText(row.roleTitle),
      about: optionalText(row.about),
      emailVerified: flag(row.emailVerified),
      profileComplete: flag(row.profileComplete),
      roles: [...new Set(roles)],
    };
}

export type ProfileChanges = Partial<{
  fullName: string;
  mobile: string;
  roleTitle: string;
  about: string;
}>;

export const workspaceAccountService = {
  async profile(
    signal?: AbortSignal,
  ): Promise<AccountProfile> {
    return decodeProfile(
      await request("/users/me", signal),
    );
  },

  async updateProfile(
    changes: ProfileChanges,
  ): Promise<AccountProfile> {
    return decodeProfile(
      await request("/users/me", undefined, "PUT", changes),
    );
  },

  async completeProfile(
    bio: string,
  ): Promise<AccountProfile> {
    const result = decodeProfile(
      await request(
        "/users/me/complete-profile",
        undefined,
        "POST",
        { bio },
      ),
    );

    if (!result.profileComplete) {
      throw new Error("Profile completion was not confirmed.");
    }

    return result;
  },

  async markStudentNotificationRead(id: string): Promise<void> {
    await request(
      `/student/notifications/${uuid(id)}/read`,
      undefined,
      "PATCH",
    );
  },

  async deleteStudentNotification(id: string): Promise<void> {
    await request(
      `/student/notifications/${uuid(id)}`,
      undefined,
      "DELETE",
    );
  },

  async notifications(
    role: WorkspaceRole,
    signal?: AbortSignal,
  ): Promise<WorkspaceNotification[]> {
    const raw = await request(
      `/${role}/notifications`,
      signal,
    );

    if (!Array.isArray(raw)) {
      throw new Error("Unsupported notification response.");
    }

    return raw.map((value: unknown) => {
      const row = record(value);

      return {
        id: uuid(row.id),
        title: text(row.title),
        body: optionalText(row.body) ?? "",
        read: flag(row.read),
        createdAt: optionalText(
          row.createdAt ?? row.created_at,
        ),
      };
    });
  },
};