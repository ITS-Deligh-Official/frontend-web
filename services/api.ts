import axios, { type AxiosRequestConfig } from "axios";
import { api } from "@/lib/axios";
import { API_BASE_URL } from "@/lib/constants";
import {
  buildTrustedSsrApiUrl,
  resolveTrustedSsrOrigin,
} from "@/lib/security/trusted-server-origin";
import type { ApiResponse } from "@/types/api";

export class ApiContractError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ApiContractError";
  }
}

function unwrapResponse<T>(value: unknown): T {
  if (!value || typeof value !== "object") {
    throw new ApiContractError(
      "Invalid API response.",
    );
  }

  const envelope = value as {
    success?: unknown;
    message?: unknown;
    data?: T;
  };

  if (envelope.success !== true) {
    throw new ApiContractError(
      typeof envelope.message === "string" &&
        envelope.message.trim()
        ? envelope.message
        : "The requested operation was unsuccessful.",
    );
  }

  // Successful void operations may omit the data field.
  // Individual domain services validate their required payloads.
  return envelope.data as T;
}

async function request<T>(
  method: AxiosRequestConfig["method"],
  url: string,
  body?: unknown,
  params?: Record<string, unknown>,
): Promise<T> {
  if (typeof window !== "undefined") {
    const { data } = await api.request<ApiResponse<T>>({
      method,
      url,
      data: body,
      params,
    });
    return unwrapResponse<T>(data);
  }

  // Server-to-server calls may forward session cookies only to a trusted,
  // operator-configured origin. Never use incoming Host/X-Forwarded-Proto here.
  const trustedOrigin = resolveTrustedSsrOrigin({
    internalOrigin: process.env.INTERNAL_FRONTEND_ORIGIN,
    publicOrigin: process.env.FRONTEND_ORIGIN,
    nodeEnv: process.env.NODE_ENV,
  });
  const destination = buildTrustedSsrApiUrl(trustedOrigin, API_BASE_URL, url);
  const { headers } = await import("next/headers");
  const cookie = (await headers()).get("cookie") ?? "";

  const { data } = await axios.request<ApiResponse<T>>({
    method,
    url: destination,
    data: body,
    params,
    timeout: Number(process.env.NEXT_PUBLIC_API_TIMEOUT_MS ?? "15000"),
    headers: { Accept: "application/json", Cookie: cookie },
    maxRedirects: 0,
  });
  return unwrapResponse<T>(data);
}
export const get = <T>(url: string, params?: Record<string, unknown>) =>
  request<T>("GET", url, undefined, params);
export const post = <T>(url: string, body?: unknown) =>
  request<T>("POST", url, body);
export const put = <T>(url: string, body?: unknown) =>
  request<T>("PUT", url, body);
export const patch = <T>(url: string, body?: unknown) =>
  request<T>("PATCH", url, body);
export const del = <T>(url: string) => request<T>("DELETE", url);
