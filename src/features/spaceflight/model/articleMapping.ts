import { isRecord } from "@/core/validation/guards";

import type { Article } from "./Article";

type ApiArticle = {
  id: number;
  title: string;
  summary: string;
  url: string;
  image_url: string | null;
  news_site: string;
  published_at: string;
};

// Feeds that mirror blog posts end the summary with "The post <title> appeared
// first on <site>." or cut it off with "[…]".
const POST_FOOTER = /\s*The post .{0,300}? appeared first on [^\n]*\s*$/s;
const CUT_OFF = /\s*\[(?:…|\.\.\.)\]\s*$/;

/** The summary without the blog footer; a cut-off text ends in "…". */
export function cleanSummary(summary: string): string {
  const text = summary.replace(POST_FOOTER, "");
  return (CUT_OFF.test(text) ? text.replace(CUT_OFF, "…") : text).trim();
}

export function mapArticle(item: ApiArticle): Article {
  return {
    id: item.id,
    title: item.title,
    summary: typeof item.summary === "string" ? cleanSummary(item.summary) : item.summary,
    url: item.url,
    imageUrl: item.image_url || null,
    site: item.news_site,
    publishedAt: item.published_at,
  };
}

const isWebUrl = (value: string) => /^https?:\/\//i.test(value);

export function isArticle(value: unknown): value is Article {
  return (
    isRecord(value) &&
    typeof value.id === "number" &&
    typeof value.title === "string" &&
    typeof value.summary === "string" &&
    typeof value.url === "string" &&
    isWebUrl(value.url) &&
    (value.imageUrl === null || typeof value.imageUrl === "string") &&
    typeof value.site === "string" &&
    typeof value.publishedAt === "string"
  );
}

/**
 * Maps the API response; entries that are not complete stories are dropped.
 * Null when the answer is not a list of stories at all, so it is never stored
 * or shown as "no news".
 */
export function parseApiArticles(raw: unknown): Article[] | null {
  if (!isRecord(raw) || !Array.isArray(raw.results)) return null;
  return raw.results
    .filter(isRecord)
    .map((item) => mapArticle(item as ApiArticle))
    .filter(isArticle);
}

/** Reads a stored list of articles; null when it is not one. */
export function parseArticles(raw: unknown): Article[] | null {
  return Array.isArray(raw) && raw.every(isArticle) ? raw : null;
}

/** Reads the saved list; one damaged entry is skipped, the rest stay. */
export function parseSavedArticles(raw: unknown): Article[] {
  return Array.isArray(raw) ? raw.filter(isArticle) : [];
}
