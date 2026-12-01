// Pure freshness rule for cachedJson; no storage, so node:test can load it.

export type CacheState = "fresh" | "stale" | "expired";

/**
 * How usable a value fetched at `fetchedAt` is at `now`: fresh under the TTL,
 * stale up to `maxStaleMs` (a fallback when a refresh fails), expired after.
 * A future timestamp (the clock changed) counts as stale.
 */
export function cacheState(
  fetchedAt: number,
  now: number,
  ttlMs: number,
  maxStaleMs = Number.POSITIVE_INFINITY,
): CacheState {
  const age = now - fetchedAt;
  if (age >= 0 && age < ttlMs) return "fresh";
  return age < 0 || age <= maxStaleMs ? "stale" : "expired";
}
