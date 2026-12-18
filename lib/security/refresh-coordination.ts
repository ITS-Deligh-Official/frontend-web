import { createHash } from "node:crypto";

export type RotatedSession = {
  accessToken: string;
  refreshToken: string;
};

// Per-Node-process single-flight, not a distributed rotation cache.
// Next.js may bundle the two route handlers separately: share the map across
// those bundles on this Node process only, without storing raw refresh tokens.
const sharedGlobal = globalThis as typeof globalThis & {
  __delighCampusRefreshFlights?: Map<string, Promise<RotatedSession | null>>;
};
const pending = (sharedGlobal.__delighCampusRefreshFlights ??= new Map());

// Automatic refresh is a mutation: never rotate via cross-site navigation or
// unauthenticated server-side GETs that cannot forward Set-Cookie to the browser.
export function canAutoRefreshGet(fetchSite: string | null): boolean {
  return fetchSite === "same-origin";
}

export function singleFlightRefresh(
  presentedRefreshToken: string,
  rotate: () => Promise<RotatedSession | null>,
): Promise<RotatedSession | null> {
  if (!presentedRefreshToken) return Promise.resolve(null);
  const key = createHash("sha256")
    .update(presentedRefreshToken)
    .digest("hex");
  const existing = pending.get(key);
  if (existing) return existing;

  const task = Promise.resolve().then(rotate);
  pending.set(key, task);
  // No grace caching after completion: reusing a rotated token must be rejected.
  const cleanup = () => {
    if (pending.get(key) === task) pending.delete(key);
  };
  void task.then(cleanup, cleanup);
  return task;
}
