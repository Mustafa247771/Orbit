import { enqueueByKey } from "@/core/async/keyedQueue";
import { readJson, writeJson } from "@/core/storage/jsonCache";
import type { ApodEntry } from "./Apod";
import { emptyApodCache, mergeEntries, parseCache } from "./apodCache";
import type { ApodCache } from "./apodCache";

// v2: older copies hold page footer text in the explanation, and past days never expire.
const FILE_NAME = "apod-cache-v2.json";

export async function readCache(): Promise<ApodCache> {
  try {
    return parseCache(await readJson(FILE_NAME));
  } catch {
    return emptyApodCache(); // A corrupt cache is just a cold cache.
  }
}

// Re-reads the cache inside the queue, merges the new entries and saves. A full
// disk must not prevent showing the fetched picture.
export function remember(entries: ApodEntry[]): Promise<void> {
  return enqueueByKey(FILE_NAME, async () => {
    const merged = mergeEntries(await readCache(), entries, Date.now());
    await writeJson(FILE_NAME, merged).catch(() => undefined);
  });
}
