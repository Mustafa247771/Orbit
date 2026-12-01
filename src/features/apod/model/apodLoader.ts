import { ApodError, isApodError } from "./Apod";
import type { ApodEntry } from "./Apod";
import { anyEntry, freshEntry } from "./apodCache";
import { readCache, remember } from "./apodCacheStore";
import { addDays } from "./apodDates";
import { apodErrorMessage } from "./apodParsing";
import { getDay, getRange } from "./ApodService";

export type ApodDayResult = {
  entry: ApodEntry;
  /** "cache" only when loading failed and an older saved copy is shown instead. */
  source: "live" | "cache";
  /** Friendly message when live loading failed and a cached copy is shown instead. */
  error: string | null;
  /** The requested day when it is not published yet and the previous day is shown instead. */
  fallbackFrom: string | null;
};

// "out-of-range" counts as not published for a day that is today or later.
const notPublished = (error: unknown, date: string, today: string) =>
  isApodError(error) &&
  date >= today &&
  (error.code === "not-published" || error.code === "out-of-range");

const noPicture = () => new ApodError("not-published", "No picture for that date.");

// Dates being fetched right now, so overlapping requests share one answer.
const pending = new Map<string, Promise<ApodEntry>>();

async function requestDates(
  dates: readonly string[],
  today: string,
  force: boolean,
) {
  const cache = await readCache();
  const now = Date.now();
  const requested = [...new Set(dates)].sort();
  const missing = requested.filter(
    (date) =>
      !pending.has(date) && (force || !freshEntry(cache, date, today, now)),
  );
  const ranges: string[][] = [];
  for (const date of missing) {
    const last = ranges.at(-1);
    if (last && addDays(last[last.length - 1], 1) === date) last.push(date);
    else ranges.push([date]);
  }
  for (const range of ranges) {
    const start = range[0];
    const end = range[range.length - 1];
    const fetched = (
      range.length === 1
        ? getDay(start).then((entry) => [entry])
        : getRange(start, end)
    )
      .catch((error: unknown) => {
        if (start < end && notPublished(error, end, today))
          return getRange(start, addDays(end, -1));
        throw error;
      })
      .then(async (entries) => {
        await remember(entries);
        return entries;
      });
    for (const date of range) {
      const task = fetched
        .then((entries) => {
          const entry = entries.find((item) => item.date === date);
          if (!entry) throw noPicture();
          return entry;
        })
        .finally(() => pending.delete(date));
      pending.set(date, task);
    }
  }
  return Promise.allSettled(
    dates.map((date) => {
      const fresh = freshEntry(cache, date, today, now);
      return pending.get(date) ?? (fresh ? Promise.resolve(fresh) : Promise.reject(noPicture()));
    }),
  );
}

export async function loadDay(
  date: string,
  today: string,
  force = false,
): Promise<ApodDayResult> {
  const [result] = await requestDates([date], today, force);
  if (result.status === "fulfilled") {
    return {
      entry: result.value,
      source: "live",
      error: null,
      fallbackFrom: null,
    };
  }
  if (notPublished(result.reason, date, today)) {
    const previous = await loadDay(addDays(date, -1), today, force);
    return { ...previous, fallbackFrom: date };
  }
  const stale = anyEntry(await readCache(), date);
  if (stale) {
    return {
      entry: stale,
      source: "cache",
      error: apodErrorMessage(result.reason),
      fallbackFrom: null,
    };
  }
  throw result.reason;
}

export async function loadDates(
  dates: readonly string[],
  today: string,
  force = false,
): Promise<ApodEntry[]> {
  const results = await requestDates(dates, today, force);
  const cache = await readCache();
  const entries = results.flatMap((result, index) => {
    const entry =
      result.status === "fulfilled"
        ? result.value
        : anyEntry(cache, dates[index]);
    return entry ? [entry] : [];
  });
  const failure = results.find((result) => result.status === "rejected");
  if (!entries.length && failure?.status === "rejected") throw failure.reason;
  return entries;
}
