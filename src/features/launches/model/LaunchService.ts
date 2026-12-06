import { cachedJson } from "@/core/cache/cachedJson";
import { requestJson } from "@/core/network/requestJson";

import type { Launch } from "./Launch";
import { NO_LAUNCHES_MESSAGE } from "./launchErrors";
import {
  parseApiLaunches,
  parseCachedLaunches,
  upcomingLaunches,
} from "./launchMapping";

const API_URL =
  "https://ll.thespacedevs.com/2.3.0/launches/upcoming/?limit=12&mode=normal&format=json";
const CACHE_KEY = "upcoming-launches-v2.json";
const CACHE_TTL_MS = 15 * 60 * 1000;
const MAX_STALE_MS = 24 * 60 * 60 * 1000;
// The API allows only 15 requests an hour, so repeated pulls reuse a fresh answer.
const MIN_FORCE_GAP_MS = 60 * 1000;

let lastAnswerAt = 0;

export type UpcomingLaunches = {
  launches: Launch[];
  /** When the shown list was received from the API. */
  fetchedAt: number;
  /** Why a request failed when the list is a saved copy; null otherwise. */
  failure: unknown;
};

let pending: Promise<UpcomingLaunches> | null = null;

export function getUpcomingLaunches(force = false): Promise<UpcomingLaunches> {
  if (force) return loadUpcoming(true);
  // The screen and the reminder sync both reload when the app returns to the
  // front; they share one request.
  pending ??= loadUpcoming(false).finally(() => {
    pending = null;
  });
  return pending;
}

async function loadUpcoming(force: boolean): Promise<UpcomingLaunches> {
  let failure: unknown = null;
  const { value, fetchedAt, source } = await cachedJson({
    key: CACHE_KEY,
    ttlMs: CACHE_TTL_MS,
    maxStaleMs: MAX_STALE_MS,
    force: force && Date.now() - lastAnswerAt >= MIN_FORCE_GAP_MS,
    fetch: () =>
      requestJson(API_URL, { headers: { Accept: "application/json" } })
        .then(parseApiLaunches)
        .catch((caught: unknown) => {
          failure = caught;
          throw caught;
        }),
    parse: parseCachedLaunches,
  });
  if (source === "live") lastAnswerAt = Date.now();
  const launches = upcomingLaunches(value, Date.now());
  if (!launches.length) throw failure ?? new Error(NO_LAUNCHES_MESSAGE);
  return { launches, fetchedAt, failure };
}
