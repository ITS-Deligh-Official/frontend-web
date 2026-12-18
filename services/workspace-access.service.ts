import type { DashboardRole } from "@/data/dashboardNav";

export const WORKSPACE_ROLES = [
  "super_admin",
  "admin",
  "institution",
  "trainer",
  "student",
  "recruiter",
] as const satisfies readonly DashboardRole[];

export type WorkspaceAccess = {
  userId: string;
  permissionsByRole: Partial<
    Record<DashboardRole, readonly string[]>
  >;
  institutionAccessGranted: boolean;
};

function record(
  value: unknown,
): Record<string, unknown> {
  if (
    !value ||
    typeof value !== "object" ||
    Array.isArray(value)
  ) {
    throw new Error("Invalid workspace access response.");
  }

  return value as Record<string, unknown>;
}

function validate(value: unknown): WorkspaceAccess {
  const data = record(value);

  if (
    typeof data.userId !== "string" ||
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
      data.userId,
    ) ||
    typeof data.institutionAccessGranted !== "boolean"
  ) {
    throw new Error("Invalid workspace access identity.");
  }

  const rawPermissions = record(data.permissionsByRole);

  const entries = Object.entries(rawPermissions);

  if (
    entries.length === 0 ||
    entries.length > WORKSPACE_ROLES.length
  ) {
    throw new Error("Invalid workspace role inventory.");
  }

  const permissionsByRole: WorkspaceAccess["permissionsByRole"] = {};

  for (const [role, raw] of entries) {
    if (
      !WORKSPACE_ROLES.some(item => item === role) ||
      !Array.isArray(raw) ||
      raw.length > 1000 ||
      !raw.every(
        item =>
          typeof item === "string" &&
          item.length > 0 &&
          item.length <= 120 &&
          /^[a-z0-9]+(?::[a-z0-9_-]+)+$/.test(item),
      )
    ) {
      throw new Error("Invalid workspace permission record.");
    }

    permissionsByRole[role as DashboardRole] =
      [...new Set<string>(raw)];
  }

  if (
    !data.institutionAccessGranted &&
    (permissionsByRole.institution?.length ?? 0) > 0
  ) {
    throw new Error("Inconsistent institution access state.");
  }

  if (
    data.institutionAccessGranted &&
    !Object.prototype.hasOwnProperty.call(
      permissionsByRole,
      "institution",
    )
  ) {
    throw new Error("Invalid institution role state.");
  }

  return {
    userId: data.userId,
    permissionsByRole,
    institutionAccessGranted:
      data.institutionAccessGranted,
  };
}

export async function getWorkspaceAccess(
  signal: AbortSignal,
): Promise<WorkspaceAccess> {
  const response = await fetch(
    "/api/backend/v1/users/me/workspace-access",
    {
      method: "GET",
      credentials: "same-origin",
      cache: "no-store",
      signal,
      redirect: "error",
      headers: {
        Accept: "application/json",
      },
    },
  );

  if (response.status === 401) {
    throw new Error(
      "Your session has expired. Please sign in again.",
    );
  }

  if (response.status === 403) {
    throw new Error(
      "Your account is not authorized for this workspace.",
    );
  }

  if (!response.ok) {
    throw new Error(
      `Workspace access verification failed (${response.status}).`,
    );
  }

  const envelope = record(
    await response.json().catch(() => null),
  );

  if (envelope.success !== true) {
    throw new Error(
      "Workspace permissions could not be verified.",
    );
  }

  return validate(envelope.data);
}