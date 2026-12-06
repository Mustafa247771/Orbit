import { CATEGORIES, type CategoryId } from "./categories";

const ARTICLES_URL = "https://api.spaceflightnewsapi.net/v4/articles/";

/** Stories shown for one topic. */
export const STORIES_SHOWN = 24;
// A topic search is loose ("mars" also finds "Marshall"), so ask for more than
// is shown and keep the stories that really match.
const TOPIC_CANDIDATES = 60;

/** The request for the newest stories, or for those that may fit `topic`. */
export function newsUrl(topic: CategoryId): string {
  const terms: readonly string[] =
    CATEGORIES.find((category) => category.id === topic)?.terms ?? [];
  if (terms.length === 0) return `${ARTICLES_URL}?limit=${STORIES_SHOWN}`;
  const any = terms.map(encodeURIComponent).join(",");
  return `${ARTICLES_URL}?limit=${TOPIC_CANDIDATES}&summary_contains_one=${any}`;
}

/** One cache file per topic; "v2" keeps summaries stored before cleaning out. */
export function newsCacheKey(topic: CategoryId): string {
  return topic === "all" ? "spaceflight-news-v2.json" : `spaceflight-news-v2-${topic}.json`;
}
