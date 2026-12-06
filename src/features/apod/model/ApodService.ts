import { RequestError, requestJson } from "@/core/network/requestJson";
import { ApodError, isApodError } from "./Apod";
import type { ApodEntry } from "./Apod";
import { addDays } from "./apodDates";
import { isPlaceholderEntry, parseApodPosts } from "./apodPageParsing";
import {
  apodErrorFromResponse,
  parseApodEntry,
  parseApodList,
} from "./apodParsing";

const BASE_URL = "https://api.nasa.gov/planetary/apod";
// NASA's own APOD pages: one WordPress post per day, with the picture, text and credit.
const SITE_URL = "https://science.nasa.gov/wp-json/wp/v2/image-article";
const API_PAUSE_MS = 600_000;
// Shorter than the pages' limit: the pages are still there to try when the API stalls.
export const API_TIMEOUT_MS = 4000;
const SITE_TIMEOUT_MS = 10_000;
const RETRY_DELAY_MS = 800;
const DEMO_KEY = "DEMO_KEY";

function apiKey(): string {
  return process.env.EXPO_PUBLIC_NASA_API_KEY?.trim() || DEMO_KEY;
}

// True when no personal NASA key is configured (DEMO_KEY has a tight rate limit).
export function usingDemoKey(): boolean {
  return apiKey() === DEMO_KEY;
}

const wait = (ms: number) =>
  new Promise<void>((resolve) => setTimeout(resolve, ms));

function buildUrl(params: Record<string, string>): string {
  const query = new URLSearchParams({
    api_key: apiKey(),
    thumbs: "true",
    ...params,
  });
  return `${BASE_URL}?${query.toString()}`;
}

async function fetchOnce(url: string, timeoutMs: number): Promise<unknown> {
  try {
    return await requestJson(url, { timeoutMs });
  } catch (error) {
    if (!(error instanceof RequestError)) throw error;
    if (error.kind === "timeout")
      throw new ApodError("timeout", "NASA took too long to answer.");
    if (error.kind === "network")
      throw new ApodError("network", "Could not reach NASA.");
    if (error.status && error.status >= 400)
      throw apodErrorFromResponse(error.status, null);
    throw new ApodError("bad-response", "NASA sent something unexpected.");
  }
}

// One retry after a short pause for dropped connections. Server errors are not retried:
// the NASA pages below answer instead.
async function fetchJson(url: string, timeoutMs: number): Promise<unknown> {
  try {
    return await fetchOnce(url, timeoutMs);
  } catch (error) {
    if (!(isApodError(error) && error.code === "network")) throw error;
    await wait(RETRY_DELAY_MS);
    return fetchOnce(url, timeoutMs);
  }
}

let apiPausedUntil = 0;

const apiPaused = () => Date.now() < apiPausedUntil;
const pauseApi = () => {
  apiPausedUntil = Date.now() + API_PAUSE_MS;
};

/** Lets the NASA API be tried again at once (tests). */
export function resetApiPause() {
  apiPausedUntil = 0;
}

const unexpected = () =>
  new ApodError("bad-response", "NASA sent something unexpected.");

// Runs one NASA API call unless the API is paused. A failure is returned, not thrown, so
// the caller can fall back to the NASA pages. "network" does not pause the API: it may
// just be the phone that is offline.
async function tryApi<T>(
  call: () => Promise<T>,
): Promise<{ value: T | null; failure: unknown }> {
  if (apiPaused()) return { value: null, failure: null };
  try {
    return { value: await call(), failure: null };
  } catch (error) {
    if (
      isApodError(error) &&
      (error.code === "server" ||
        error.code === "bad-response" ||
        error.code === "timeout")
    )
      pauseApi();
    return { value: null, failure: error };
  }
}

function siteUrl(start: string, end: string): string {
  const query = new URLSearchParams({
    after: `${addDays(start, -1)}T23:59:59`,
    before: `${addDays(end, 1)}T00:00:00`,
    // Without it other NASA articles crowd the APOD days out of the one page read.
    search: "APOD",
    per_page: "100",
    orderby: "date",
    order: "desc",
    _fields: "date,link,title,content,featured_image",
  });
  return `${SITE_URL}?${query.toString()}`;
}

async function getRangeFromSite(
  start: string,
  end: string,
): Promise<ApodEntry[]> {
  const url = siteUrl(start, end);
  const entries = parseApodPosts(await fetchJson(url, SITE_TIMEOUT_MS));
  return entries.filter((entry) => entry.date >= start && entry.date <= end);
}

export async function getDay(date: string): Promise<ApodEntry> {
  const api = await tryApi(async () => {
    const entry = parseApodEntry(
      await fetchJson(buildUrl({ date }), API_TIMEOUT_MS),
    );
    if (!entry || isPlaceholderEntry(entry)) throw unexpected();
    return entry;
  });
  if (api.value) return api.value;

  const entries = await getRangeFromSite(date, date).catch((error: unknown) => {
    if (isApodError(error) && error.code === "not-published") throw error;
    throw api.failure ?? error;
  });
  const entry = entries.find((item) => item.date === date);
  if (!entry) throw new ApodError("not-published", "No picture for that date.");
  return entry;
}

export async function getRange(
  start: string,
  end: string,
): Promise<ApodEntry[]> {
  const api = await tryApi(async () => {
    const url = buildUrl({ start_date: start, end_date: end });
    const raw = await fetchJson(url, API_TIMEOUT_MS);
    const entries = parseApodList(raw);
    if (!entries.length && Array.isArray(raw) && raw.length) throw unexpected();
    return entries;
  });
  const good = (api.value ?? []).filter((entry) => !isPlaceholderEntry(entry));
  if (api.value && good.length === api.value.length) return api.value;
  if (api.value) pauseApi();

  try {
    const have = new Set(good.map((entry) => entry.date));
    const fromSite = await getRangeFromSite(start, end);
    return [...good, ...fromSite.filter((entry) => !have.has(entry.date))].sort(
      (a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0),
    );
  } catch (error) {
    if (good.length > 0) return good;
    throw api.failure ?? error;
  }
}
