import { cachedJson } from "@/core/cache/cachedJson";
import { RequestError, requestJson } from "@/core/network/requestJson";

import type { Article } from "./Article";
import { parseApiArticles, parseArticles } from "./articleMapping";
import { matchesCategory, type CategoryId } from "./categories";
import { newsCacheKey, newsUrl, STORIES_SHOWN } from "./newsQuery";

const CACHE_TTL_MS = 10 * 60 * 1000;
const MAX_STALE_MS = 3 * 24 * 60 * 60 * 1000;

export type NewsResult = {
  articles: Article[];
  /** True when the stories come from the phone because a refresh failed. */
  stale: boolean;
};

/** Fresh stories on `topic`, or the last ones loaded (up to three days old) when offline. */
export async function getNews(topic: CategoryId, force = false): Promise<NewsResult> {
  const { value, source, stale } = await cachedJson({
    key: newsCacheKey(topic),
    ttlMs: CACHE_TTL_MS,
    maxStaleMs: MAX_STALE_MS,
    force,
    fetch: async () => {
      const articles = parseApiArticles(
        await requestJson(newsUrl(topic), { headers: { Accept: "application/json" } }),
      );
      // An answer that is not a list of stories must not replace the saved one.
      if (!articles) {
        throw new RequestError("http", "The server sent an unreadable response.");
      }
      return topic === "all"
        ? articles
        : articles.filter((article) => matchesCategory(article, topic)).slice(0, STORIES_SHOWN);
    },
    parse: parseArticles,
  });
  // Asking again and being handed the phone's copy means the request failed.
  return { articles: value, stale: stale || (force && source === "cache") };
}
