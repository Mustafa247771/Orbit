import { cachedJson } from "@/core/cache/cachedJson";
import { requestJson } from "@/core/network/requestJson";

import type { Article } from "./Article";
import { parseApiArticles, parseArticles } from "./articleMapping";

const API_URL = "https://api.spaceflightnewsapi.net/v4/articles/?limit=24";
const CACHE_KEY = "spaceflight-news.json";
const CACHE_TTL_MS = 10 * 60 * 1000;
const MAX_STALE_MS = 3 * 24 * 60 * 60 * 1000;

/** Fresh stories, or the last ones loaded (up to three days old) when offline. */
export async function getLatestNews(force = false): Promise<Article[]> {
  const { value } = await cachedJson({
    key: CACHE_KEY,
    ttlMs: CACHE_TTL_MS,
    maxStaleMs: MAX_STALE_MS,
    force,
    fetch: () =>
      requestJson(API_URL, { headers: { Accept: "application/json" } }).then(
        parseApiArticles,
      ),
    parse: parseArticles,
  });
  return value;
}
