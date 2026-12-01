import { readJson, writeJson } from "@/core/storage/jsonCache";
import { isRecord } from "@/core/validation/guards";

import { cacheState } from "./cacheState";

export { cacheState, type CacheState } from "./cacheState";

export type CachedJsonOptions<T> = {
  /** Cache file name, unique per resource (include ids or rounded coordinates). */
  key: string;
  /** Younger than this, the cached value is used without a request. */
  ttlMs: number;
  /** When a refresh fails, a cached value up to this old is still shown. Default: any age. */
  maxStaleMs?: number;
  fetch: () => Promise<T>;
  /** Validates a cached value; null when it is unusable. */
  parse: (raw: unknown) => T | null;
  /** Skip a fresh cached value and ask the network first. */
  force?: boolean;
};

export type CachedJson<T> = {
  value: T;
  source: "live" | "cache";
  /** True when the value is past its TTL because a refresh failed. */
  stale: boolean;
  fetchedAt: number;
};

async function readCached<T>(
  key: string,
  parse: (raw: unknown) => T | null,
): Promise<{ value: T; fetchedAt: number } | null> {
  const raw = await readJson(key);
  if (!isRecord(raw) || typeof raw.fetchedAt !== "number" || !Number.isFinite(raw.fetchedAt)) {
    return null;
  }
  const value = parse(raw.value);
  return value === null ? null : { value, fetchedAt: raw.fetchedAt };
}

/** Cache-first JSON loading with a stale fallback when the network fails. */
export async function cachedJson<T>({
  key,
  ttlMs,
  maxStaleMs,
  fetch,
  parse,
  force = false,
}: CachedJsonOptions<T>): Promise<CachedJson<T>> {
  const cached = await readCached(key, parse);
  const state = cached ? cacheState(cached.fetchedAt, Date.now(), ttlMs, maxStaleMs) : "expired";

  if (cached && !force && state === "fresh") {
    return { value: cached.value, source: "cache", stale: false, fetchedAt: cached.fetchedAt };
  }

  try {
    const value = await fetch();
    const fetchedAt = Date.now();
    // A value that could not be cached is still shown; the next call fetches again.
    await writeJson(key, { fetchedAt, value }).catch(() => undefined);
    return { value, source: "live", stale: false, fetchedAt };
  } catch (failure) {
    if (!cached || state === "expired") throw failure;
    return {
      value: cached.value,
      source: "cache",
      stale: state !== "fresh",
      fetchedAt: cached.fetchedAt,
    };
  }
}
