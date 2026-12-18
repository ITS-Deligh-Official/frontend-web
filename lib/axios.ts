import axios, { type InternalAxiosRequestConfig } from "axios";
import { API_BASE_URL } from "@/lib/constants";

const timeout = Number(process.env.NEXT_PUBLIC_API_TIMEOUT_MS ?? "15000");

export const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: Number.isFinite(timeout) ? timeout : 15000,
  withCredentials: true,
  headers: { "Content-Type": "application/json", Accept: "application/json" },
});

// A failed domain request must never automatically revoke a healthy session.
// Coalesce browser session probes; do not replay non-idempotent mutations.
let activeSessionProbe: Promise<number> | undefined;
function sessionStatus(): Promise<number> {
  if (activeSessionProbe) return activeSessionProbe;
  const work = fetch("/api/auth/session", {
    method: "GET",
    credentials: "same-origin",
    cache: "no-store",
  }).then((result) => result.status);
  activeSessionProbe = work;
  const cleanup = () => {
    if (activeSessionProbe === work) activeSessionProbe = undefined;
  };
  void work.then(cleanup, cleanup);
  return work;
}

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    if (error?.response?.status !== 401 || typeof window === "undefined")
      return Promise.reject(error);

    const pathname = window.location.pathname;
    if (
      ["/login", "/signup", "/forgot-password", "/reset-password", "/verify-email"]
        .some((route) => pathname.startsWith(route))
    )
      return Promise.reject(error);

    const config = error.config as
      | (InternalAxiosRequestConfig & { _delighSessionRetried?: boolean })
      | undefined;
    if (config?._delighSessionRetried) return Promise.reject(error);

    let status: number | undefined;
    try {
      status = await sessionStatus();
    } catch {
      // Network errors and 502/504 are not grounds to log the user out.
      return Promise.reject(error);
    }
    if (status === 401) {
      // Redirect without calling logout: an in-flight refresh may have already
      // rotated credentials; revoking here could invalidate a healthy session.
      window.location.assign("/login?reason=session-expired");
    } else if (
      status === 200 &&
      config &&
      ["get", "head"].includes(String(config.method ?? "get").toLowerCase())
    ) {
      config._delighSessionRetried = true;
      return api.request(config);
    }
    return Promise.reject(error);
  },
);
