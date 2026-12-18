import "server-only";
import type { NextResponse } from "next/server";
import { SERVER_CONFIG } from "@/lib/config/server";
import { API_ENDPOINTS } from "@/lib/config/shared";
import {
  singleFlightRefresh,
  type RotatedSession,
} from "@/lib/security/refresh-coordination";

/** Rotates through Spring Boot, shared only while a rotation is in flight. */
export function refreshThroughBackend(
  presentedRefreshToken: string,
): Promise<RotatedSession | null> {
  return singleFlightRefresh(presentedRefreshToken, async () => {
    const controller = new AbortController();
    const timer = setTimeout(
      () => controller.abort(),
      SERVER_CONFIG.requestTimeoutMs,
    );
    try {
      const response = await fetch(
        `${SERVER_CONFIG.backendApiUrl}${API_ENDPOINTS.refreshSession}`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json",
          },
          body: JSON.stringify({ refreshToken: presentedRefreshToken }),
          signal: controller.signal,
          cache: "no-store",
          redirect: "error",
        },
      );
      if (!response.ok) return null;
      const body: unknown = await response.json().catch(() => null);
      if (
        !body ||
        typeof body !== "object" ||
        !("success" in body) ||
        body.success !== true ||
        !("data" in body)
      ) {
        return null;
      }
      const tokens = (body as { data: unknown }).data;
      if (!tokens || typeof tokens !== "object") return null;
      const candidate = tokens as Partial<RotatedSession>;
      if (
        typeof candidate.accessToken !== "string" ||
        candidate.accessToken.trim().length === 0 ||
        candidate.accessToken.length > 16384 ||
        typeof candidate.refreshToken !== "string" ||
        candidate.refreshToken.trim().length === 0 ||
        candidate.refreshToken.length > 512
      )
        return null;
      return {
        accessToken: candidate.accessToken,
        refreshToken: candidate.refreshToken,
      };
    } finally {
      clearTimeout(timer);
    }
  });
}

export function attachRotatedCookies(
  response: NextResponse,
  rotated: RotatedSession,
): void {
  // Deliberately session-only: remember-me persistence is a separate
  // browser-session policy decision, not inferred from a raw token.
  const options = {
    httpOnly: true,
    secure: SERVER_CONFIG.cookieSecure,
    sameSite: "lax" as const,
    path: "/",
  };
  response.cookies.set(
    SERVER_CONFIG.sessionCookieName,
    rotated.accessToken,
    options,
  );
  response.cookies.set(
    SERVER_CONFIG.refreshCookieName,
    rotated.refreshToken,
    options,
  );
}
