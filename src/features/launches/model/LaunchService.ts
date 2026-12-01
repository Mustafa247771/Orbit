import { cachedJson } from "@/core/cache/cachedJson";
import { requestJson } from "@/core/network/requestJson";

import type { Launch } from "./Launch";
import {
  parseApiLaunches,
  parseCachedLaunches,
  upcomingLaunches,
} from "./launchMapping";

const API_URL =
  "https://ll.thespacedevs.com/2.3.0/launches/upcoming/?limit=12&mode=normal&format=json";
const CACHE_KEY = "upcoming-launches.json";
const CACHE_TTL_MS = 15 * 60 * 1000;
const MAX_STALE_MS = 24 * 60 * 60 * 1000;

export async function getUpcomingLaunches(
  force = false,
): Promise<{ launches: Launch[]; source: "live" | "cache" }> {
  const { value, source } = await cachedJson({
    key: CACHE_KEY,
    ttlMs: CACHE_TTL_MS,
    maxStaleMs: MAX_STALE_MS,
    force,
    fetch: () =>
      requestJson(API_URL, { headers: { Accept: "application/json" } }).then(
        parseApiLaunches,
      ),
    parse: parseCachedLaunches,
  });
  const launches = upcomingLaunches(value, Date.now());
  if (!launches.length) throw new Error("No upcoming launches were returned.");
  return { launches, source };
}
