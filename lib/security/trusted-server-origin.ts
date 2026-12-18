/**
 * Server-side authenticated requests must not derive their destination from
 * request Host or X-Forwarded-Proto headers (which can be client-controlled).
 *
 * INTERNAL_FRONTEND_ORIGIN wins when the server can reach an internal hostname;
 * otherwise use the explicitly configured FRONTEND_ORIGIN. Production must
 * configure one of these. Development defaults to loopback port 3000.
 */
export type TrustedSsrOriginConfig = {
  internalOrigin?: string;
  publicOrigin?: string;
  nodeEnv?: string;
};

export function resolveTrustedSsrOrigin({
  internalOrigin,
  publicOrigin,
  nodeEnv,
}: TrustedSsrOriginConfig): string {
  const configured = internalOrigin?.trim() || publicOrigin?.trim();
  if (!configured) {
    if (nodeEnv === "production") {
      throw new Error(
        "Configure INTERNAL_FRONTEND_ORIGIN or FRONTEND_ORIGIN for authenticated SSR requests.",
      );
    }
    return "http://127.0.0.1:3000";
  }

  let url: URL;
  try {
    url = new URL(configured);
  } catch {
    throw new Error("Trusted frontend origin must be a valid absolute URL.");
  }
  if (
    !["http:", "https:"].includes(url.protocol) ||
    !url.hostname ||
    url.username ||
    url.password ||
    url.pathname !== "/" ||
    url.search ||
    url.hash
  ) {
    throw new Error(
      "Trusted frontend origin must be an HTTP(S) origin without credentials, path, query, or fragment.",
    );
  }
  return url.origin;
}

/** Ensure API URLs remain on the configured frontend origin. */
export function buildTrustedSsrApiUrl(
  trustedOrigin: string,
  apiPrefix: string,
  endpoint: string,
): string {
  if (
    !apiPrefix.startsWith("/") ||
    apiPrefix.startsWith("//") ||
    !endpoint.startsWith("/") ||
    endpoint.startsWith("//") ||
    apiPrefix.includes("\\") ||
    endpoint.includes("\\")
  ) {
    throw new Error("Authenticated SSR API path must be relative to the local frontend.");
  }
  const destination = new URL(`${apiPrefix}${endpoint}`, `${trustedOrigin}/`);
  if (destination.origin !== trustedOrigin) {
    throw new Error("Authenticated SSR destination escaped the trusted frontend origin.");
  }
  return destination.toString();
}
