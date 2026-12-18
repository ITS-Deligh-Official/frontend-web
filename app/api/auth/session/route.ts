import { boundedJson } from "@/lib/security/web-boundary";
import { NextRequest, NextResponse } from "next/server";
import { SERVER_CONFIG } from "@/lib/config/server";
import { API_ENDPOINTS } from "@/lib/config/shared";
import { primaryRole, signRole } from "@/lib/security/session";
import { isTrustedMutationOrigin } from "@/lib/security/request";
import { attachRotatedCookies, refreshThroughBackend } from "@/lib/security/refresh-backend";
import { canAutoRefreshGet, type RotatedSession } from "@/lib/security/refresh-coordination";
import type { ApiResponse } from "@/types/api";
import type { AuthResponse, BackendLoginData } from "@/types/auth";

export const runtime = "nodejs";

async function backendFetch(path: string, init: RequestInit) {
  const controller = new AbortController();
  const timeout = setTimeout(
    () => controller.abort(),
    SERVER_CONFIG.requestTimeoutMs,
  );
  try {
    return await fetch(`${SERVER_CONFIG.backendApiUrl}${path}`, {
      ...init,
      signal: controller.signal,
      redirect: "error",
      cache: "no-store",
    });
  } finally {
    clearTimeout(timeout);
  }
}

export async function POST(request: NextRequest) {
  if (!isTrustedMutationOrigin(request)) {
    return NextResponse.json(
      { success: false, message: "Cross-site request rejected." },
      { status: 403 },
    );
  }
  const payload = await boundedJson(request, 16 * 1024).catch(() => null) as Record<string, unknown> | null;
  if (
    !payload ||
    typeof payload.email !== "string" ||
    typeof payload.password !== "string"
  ) {
    return NextResponse.json(
      { success: false, message: "Invalid login request." },
      { status: 400 },
    );
  }
  const email = payload.email.trim().toLowerCase();
  if (
    !email ||
    email.length > 254 ||
    payload.password.length < 8 ||
    new TextEncoder().encode(payload.password).length > 72 ||
    (payload.rememberMe !== undefined && typeof payload.rememberMe !== "boolean")
  )
    return NextResponse.json(
      { success: false, message: "Invalid login request." },
      { status: 400 },
    );
  let upstream: Response;
  try {
    upstream = await backendFetch(API_ENDPOINTS.login, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({ email, password: payload.password }),
    });
  } catch (error) {
    const timedOut = error instanceof Error && error.name === "AbortError";
    return NextResponse.json(
      {
        success: false,
        message: timedOut
          ? "Authentication service timed out."
          : "Authentication service is unavailable.",
      },
      { status: timedOut ? 504 : 502 },
    );
  }
  const body = (await upstream
    .json()
    .catch(() => null)) as ApiResponse<BackendLoginData> | null;
  if (!upstream.ok) {
    return NextResponse.json(
      { success: false, message: body?.message ?? "Authentication failed." },
      {
        status: upstream.status,
        headers: { "Cache-Control": "no-store" },
      },
    );
  }

  const data = body?.data;
  const validRoles = new Set([
    "SUPER_ADMIN",
    "ADMIN",
    "STUDENT",
    "TRAINER",
    "RECRUITER",
    "INSTITUTION",
  ]);

  if (
    body?.success !== true ||
    !data ||
    typeof data.accessToken !== "string" ||
    !data.accessToken.trim() || data.accessToken.length > 8192 ||
    typeof data.refreshToken !== "string" ||
    !data.refreshToken.trim() || data.refreshToken.length > 512 ||
    typeof data.userId !== "string" ||
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(data.userId) ||
    typeof data.fullName !== "string" ||
    !data.fullName.trim() ||
    typeof data.email !== "string" ||
    !data.email.trim() ||
    data.emailVerified !== true ||
    !Array.isArray(data.roles) ||
    data.roles.length === 0 ||
    !data.roles.every(
      (item) =>
        typeof item === "string" &&
        validRoles.has(item.trim().toUpperCase()),
    )
  ) {
    return NextResponse.json(
      {
        success: false,
        message: "Authentication service returned an invalid session.",
      },
      {
        status: 502,
        headers: { "Cache-Control": "no-store" },
      },
    );
  }
  const role = primaryRole(data.roles);
  const session: AuthResponse = {
    user: {
      id: data.userId,
      fullName: data.fullName,
      email: data.email,
      role,
      roles: (data.roles ?? []).map((item) =>
        item.trim().toLowerCase(),
      ) as AuthResponse["user"]["roles"],
      emailVerified: data.emailVerified,
    },
  };
  const response = NextResponse.json({ success: true, data: session }, { headers: { "Cache-Control": "no-store" } });
  const cookie = {
    httpOnly: true,
    secure: SERVER_CONFIG.cookieSecure,
    sameSite: "lax" as const,
    path: "/",
    maxAge: payload.rememberMe
      ? SERVER_CONFIG.sessionRememberMaxAgeSeconds
      : undefined,
  };
  response.cookies.set(
    SERVER_CONFIG.sessionCookieName,
    data.accessToken,
    cookie,
  );
  if (data.refreshToken) {
    response.cookies.set(
      SERVER_CONFIG.refreshCookieName,
      data.refreshToken,
      cookie,
    );
  }
  response.cookies.set(SERVER_CONFIG.roleCookieName, signRole(role), cookie);
  return response;
}

export async function GET(request: NextRequest) {
  const token = request.cookies.get(SERVER_CONFIG.sessionCookieName)?.value;
  const refreshToken = request.cookies.get(SERVER_CONFIG.refreshCookieName)?.value;
  if (!token && !refreshToken)
    return NextResponse.json(
      { success: false, message: "Unauthenticated." },
      { status: 401, headers: { "Cache-Control": "no-store" } },
    );

  try {
    const fetchUser = (accessToken: string) =>
      backendFetch(API_ENDPOINTS.currentUser, {
        headers: {
          Authorization: `Bearer ${accessToken}`,
          Accept: "application/json",
        },
      });

    let upstream = token ? await fetchUser(token) : undefined;
    let rotated: RotatedSession | null = null;
    if (
      (!upstream || upstream.status === 401) &&
      refreshToken &&
      canAutoRefreshGet(request.headers.get("sec-fetch-site"))
    ) {
      rotated = await refreshThroughBackend(refreshToken);
      if (rotated) upstream = await fetchUser(rotated.accessToken);
    }
    if (!upstream)
      return NextResponse.json(
        { success: false, message: "Unauthenticated." },
        { status: 401, headers: { "Cache-Control": "no-store" } },
      );

    const body: unknown = await upstream.json().catch(() => null);
    const response = NextResponse.json(body, {
      status: upstream.status,
      headers: { "Cache-Control": "no-store" },
    });
    if (rotated) attachRotatedCookies(response, rotated);

    // Keep the signed role hint in sync with the authoritative user endpoint.
    // This cookie never grants access on its own; the backend remains the gate.
    if (upstream.ok && body && typeof body === "object") {
      const payload = body as { data?: unknown; user?: unknown };
      const user = payload.data ?? payload.user;
      if (user && typeof user === "object") {
        const record = user as { roles?: unknown; role?: unknown };
        const roles = Array.isArray(record.roles)
          ? record.roles.filter((item): item is string => typeof item === "string")
          : typeof record.role === "string"
            ? [record.role]
            : [];
        if (roles.length > 0) {
          response.cookies.set(
            SERVER_CONFIG.roleCookieName,
            signRole(primaryRole(roles)),
            {
              httpOnly: true,
              secure: SERVER_CONFIG.cookieSecure,
              sameSite: "lax",
              path: "/",
            },
          );
        }
      }
    }
    return response;
  } catch (error) {
    const timedOut = error instanceof Error && error.name === "AbortError";
    return NextResponse.json(
      {
        success: false,
        message: timedOut ? "Session check timed out." : "Session service unavailable.",
      },
      { status: timedOut ? 504 : 502 },
    );
  }
}
