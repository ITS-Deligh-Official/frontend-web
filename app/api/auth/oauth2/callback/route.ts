import { publicOrigin } from "@/lib/security/web-boundary";
import { NextRequest, NextResponse } from "next/server";

import { SERVER_CONFIG } from "@/lib/config/server";
import { API_ENDPOINTS, getRoleHome } from "@/lib/config/shared";
import {
  primaryRole,
  signRole,
} from "@/lib/security/session";

export async function GET(request: NextRequest) {
  const origin = publicOrigin(process.env.FRONTEND_ORIGIN);
  if (!origin) return new NextResponse(null,{status:503,headers:{"Cache-Control":"no-store"}});
  const redirect = (path:string) => NextResponse.redirect(new URL(path,origin),{headers:{"Cache-Control":"no-store","Referrer-Policy":"no-referrer"}});
  const sessionCookie = request.cookies.get(
    SERVER_CONFIG.sessionCookieName,
  )?.value;

  // Backend must have set both cookies on this public frontend host.
  // A cross-host OAuth callback cannot transfer host-only cookies.
  const refreshCookie = request.cookies.get(
    SERVER_CONFIG.refreshCookieName,
  )?.value;
  if (!sessionCookie || !refreshCookie) {
    console.warn("CAMPUS_GOOGLE_HANDOFF COOKIES_MISSING");
    return redirect("/login?error=oauth_failed");
  }

  const controller = new AbortController();
  const timeout = setTimeout(
    () => controller.abort(),
    SERVER_CONFIG.requestTimeoutMs,
  );

  try {
    const backendResponse = await fetch(
      `${SERVER_CONFIG.backendApiUrl}${API_ENDPOINTS.currentUser}`,
      {
        method: "GET",
        headers: {
          Accept: "application/json",
          Authorization: `Bearer ${sessionCookie}`,
        },
        cache: "no-store",
        redirect: "error",
        signal: controller.signal,
      },
    );

    if (!backendResponse.ok) {
      console.warn("CAMPUS_GOOGLE_HANDOFF CURRENT_USER_REJECTED");
      return redirect("/login?error=oauth_failed");
    }

    const body = await backendResponse.json();

    const user = body?.data;
    if (body?.success !== true || user?.emailVerified !== true) {
      console.warn("CAMPUS_GOOGLE_HANDOFF USER_INVALID");
      return redirect("/login?error=oauth_failed");
    }

    const roles: string[] = Array.isArray(user?.roles)
      ? user.roles
      : user?.role
        ? [user.role]
        : [];

    const knownRoles = new Set([
      "SUPER_ADMIN",
      "ADMIN",
      "STUDENT",
      "TRAINER",
      "RECRUITER",
      "INSTITUTION",
    ]);

    if (
      roles.length === 0 ||
      !roles.every(
        (item) =>
          typeof item === "string" &&
          knownRoles.has(item.trim().toUpperCase()),
      )
    ) {
      console.warn("CAMPUS_GOOGLE_HANDOFF ROLE_INVALID");
      return redirect("/login?error=oauth_failed");
    }

    const role = primaryRole(roles);

    const needsProfile = request.nextUrl.searchParams.get("onboarding") === "1"
      && ["student","trainer","recruiter"].includes(role)
      && (typeof user.mobile !== "string" || !user.mobile.trim());
    const response = redirect(needsProfile ? `/${role}/profile` : getRoleHome(role));

    response.cookies.set(
      SERVER_CONFIG.roleCookieName,
      signRole(role),
      {
        httpOnly: true,
        secure: SERVER_CONFIG.cookieSecure,
        sameSite: "lax",
        path: "/",
        maxAge: SERVER_CONFIG.sessionRememberMaxAgeSeconds,
      },
    );

    console.info("CAMPUS_GOOGLE_HANDOFF ROLE_COOKIE_ISSUED");
    return response;
  } catch {
    console.warn("CAMPUS_GOOGLE_HANDOFF REQUEST_FAILED");
    return redirect("/login?error=oauth_failed");
  } finally {
    clearTimeout(timeout);
  }
}
