import { LINK_COOKIE } from "@/lib/security/web-boundary";
import { NextRequest, NextResponse } from "next/server";
import { API_ENDPOINTS } from "@/lib/config/shared";
import { SERVER_CONFIG } from "@/lib/config/server";
import { isTrustedMutationOrigin } from "@/lib/security/request";

/** Clears local credentials and asks Spring Boot to revoke the refresh token. */
export async function POST(request: NextRequest) {
  if (!isTrustedMutationOrigin(request))
    return NextResponse.json(
      { success: false, message: "Cross-site request rejected." },
      { status: 403 },
    );
  const refreshToken = request.cookies.get(
    SERVER_CONFIG.refreshCookieName,
  )?.value;
  const accessToken = request.cookies.get(
    SERVER_CONFIG.sessionCookieName,
  )?.value;
  // Notify Spring Boot even if only the access token remains in the browser.
  let serverRevocationConfirmed = !refreshToken && !accessToken;

  if (refreshToken || accessToken) {
    const controller = new AbortController();
    const timeout = setTimeout(
      () => controller.abort(),
      SERVER_CONFIG.requestTimeoutMs,
    );
    try {
      const upstream = await fetch(
        `${SERVER_CONFIG.backendApiUrl}${API_ENDPOINTS.revokeSession}`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json",
            ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
          },
          body: JSON.stringify({ refreshToken }),
          signal: controller.signal,
          cache: "no-store",
          redirect: "error",
        },
      );
      const envelope = await upstream.json().catch(() => null);

      serverRevocationConfirmed =
        upstream.ok && envelope?.success === true;
    } catch {
      serverRevocationConfirmed = false;
    } finally {
      clearTimeout(timeout);
    }
  }
  const response = NextResponse.json(
    {
      success: true,
      data: {
        localCredentialsCleared: true,
        serverRevocationConfirmed,
      },
    },
    {
      headers: {
        "Cache-Control": "no-store",
      },
    },
  );
  const expired = {
    httpOnly: true,
    secure: SERVER_CONFIG.cookieSecure,
    sameSite: "lax" as const,
    path: "/",
    maxAge: 0,
  };
  response.cookies.set(SERVER_CONFIG.sessionCookieName, "", expired);
  response.cookies.set(SERVER_CONFIG.refreshCookieName, "", expired);
  response.cookies.set(SERVER_CONFIG.roleCookieName, "", expired);
  response.cookies.set(LINK_COOKIE, "", {...expired, secure: true});
  return response;
}
