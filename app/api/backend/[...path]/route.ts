import { boundedBody, blockedProxyPath } from "@/lib/security/web-boundary";
import { NextRequest, NextResponse } from "next/server";
import { SERVER_CONFIG } from "@/lib/config/server";
import { isTrustedMutationOrigin } from "@/lib/security/request";
import {
  attachRotatedCookies,
  refreshThroughBackend,
} from "@/lib/security/refresh-backend";
import { canAutoRefreshGet, type RotatedSession } from "@/lib/security/refresh-coordination";

export const runtime = "nodejs";
const ALLOWED_METHODS = new Set(["GET", "POST", "PUT", "PATCH", "DELETE"]);
const MAX_REQUEST_BODY_BYTES = 10 * 1024 * 1024;

async function timedFetch(input: string | URL, init: RequestInit) {
  const controller = new AbortController();
  const timeout = setTimeout(
    () => controller.abort(),
    SERVER_CONFIG.requestTimeoutMs,
  );
  try {
    return await fetch(input, {
      ...init,
      signal: controller.signal,
      redirect: "error",
      cache: "no-store",
    });
  } finally {
    clearTimeout(timeout);
  }
}

async function proxy(
  request: NextRequest,
  context: { params: Promise<{ path: string[] }> },
) {
  if (!ALLOWED_METHODS.has(request.method))
    return NextResponse.json(
      { success: false, message: "Method not allowed." },
      { status: 405 },
    );
  if (!isTrustedMutationOrigin(request))
    return NextResponse.json(
      { success: false, message: "Cross-site request rejected." },
      { status: 403 },
    );
  const contentLength = Number(request.headers.get("content-length") ?? "0");
  if (
    !Number.isFinite(contentLength) ||
    contentLength < 0 ||
    contentLength > MAX_REQUEST_BODY_BYTES
  )
    return NextResponse.json(
      { success: false, message: "Request body is too large." },
      { status: 413 },
    );

  const { path } = await context.params;

  if (
    !Array.isArray(path) ||
    path.length === 0 ||
    path.length > 32 ||
    path.some(
      (segment) =>
        !segment ||
        segment.length > 512 ||
        segment === "." ||
        segment === ".." ||
        /[\/\\\u0000-\u001f\u007f]/.test(segment),
    )
  ) {
    return NextResponse.json(
      {
        success: false,
        message: "Invalid API path.",
      },
      {
        status: 400,
        headers: { "Cache-Control": "no-store" },
      },
    );
  }
  const inviteAccept = request.method === "POST" && path.join("/") === "v1/auth/admin-invitations/accept";
  if (!inviteAccept && blockedProxyPath(path)) return NextResponse.json({success:false,message:"Use the dedicated authentication route."},{status:404,headers:{"Cache-Control":"no-store"}});
  const accessToken = request.cookies.get(
    SERVER_CONFIG.sessionCookieName,
  )?.value;
  const refreshToken = request.cookies.get(
    SERVER_CONFIG.refreshCookieName,
  )?.value;
  const destination = new URL(
    `${SERVER_CONFIG.backendApiUrl}/${path.map(encodeURIComponent).join("/")}`,
  );
  request.nextUrl.searchParams.forEach((value, key) =>
    destination.searchParams.append(key, value),
  );
  let requestBody: ArrayBuffer | undefined;
  try {
    requestBody = ["GET", "HEAD"].includes(request.method)
      ? undefined
      : (await boundedBody(request, MAX_REQUEST_BODY_BYTES)).buffer as ArrayBuffer;
  } catch {
    return NextResponse.json(
      { success: false, message: "Unable to read request body." },
      { status: 400 },
    );
  }
  if (requestBody && requestBody.byteLength > MAX_REQUEST_BODY_BYTES)
    return NextResponse.json(
      { success: false, message: "Request body is too large." },
      { status: 413 },
    );
  const contentType = request.headers.get("content-type");

  const send = (token?: string) => {
    const requestedCsv =
      request.method === "POST" &&
      path.join("/") === "v1/recruiter/reports/export" &&
      request.headers.get("accept")?.toLowerCase().includes("text/csv");

    const headers = new Headers({
      Accept: requestedCsv ? "text/csv" : "application/json",
    });
    if (contentType) headers.set("Content-Type", contentType);
    if (token) headers.set("Authorization", `Bearer ${token}`);
    return timedFetch(destination, {
      method: request.method,
      headers,
      body: requestBody,
    });
  };

  try {
    let upstream = await send(inviteAccept ? undefined : accessToken);
    let rotated: RotatedSession | null = null;

    // Concurrent 401s in this Node process share the same rotation promise.
    if (
      !inviteAccept && upstream.status === 401 &&
      refreshToken &&
      (request.method === "GET" && canAutoRefreshGet(request.headers.get("sec-fetch-site")))
    ) {
      rotated = await refreshThroughBackend(refreshToken);
      if (rotated) upstream = await send(rotated.accessToken);
    }

    const responseHeaders = new Headers();
    for (const name of [
      "content-type",
      "content-disposition",
      "cache-control",
    ]) {
      const value = upstream.headers.get(name);
      if (value) responseHeaders.set(name, value);
    }
    // Authenticated proxy responses must not be stored by shared caches.
    responseHeaders.set("Cache-Control", "no-store");
    const response = new NextResponse(upstream.body, {
      status: upstream.status,
      headers: responseHeaders,
    });
    if (rotated) attachRotatedCookies(response, rotated);
    return response;
  } catch (error) {
    const timedOut = error instanceof Error && error.name === "AbortError";
    return NextResponse.json(
      {
        success: false,
        message: timedOut
          ? "The service timed out."
          : "The service is temporarily unavailable.",
      },
      { status: timedOut ? 504 : 502 },
    );
  }
}
export const GET = proxy;
export const POST = proxy;
export const PUT = proxy;
export const PATCH = proxy;
export const DELETE = proxy;
