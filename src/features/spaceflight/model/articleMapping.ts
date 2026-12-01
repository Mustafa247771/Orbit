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
  featured: boolean;
};

export function mapArticle(item: ApiArticle): Article {
  return {
    id: item.id,
    title: item.title,
    summary: item.summary,
    url: item.url,
    imageUrl: item.image_url || null,
    site: item.news_site,
    publishedAt: item.published_at,
    featured: item.featured,
  };
}

export function isArticle(value: unknown): value is Article {
  return (
    isRecord(value) &&
    typeof value.id === "number" &&
    typeof value.title === "string" &&
    typeof value.summary === "string" &&
    typeof value.url === "string" &&
    (value.imageUrl === null || typeof value.imageUrl === "string") &&
    typeof value.site === "string" &&
    typeof value.publishedAt === "string" &&
    typeof value.featured === "boolean"
  );
}

/** Maps the API response; entries that are not complete stories are dropped. */
export function parseApiArticles(raw: unknown): Article[] {
  const results = isRecord(raw) && Array.isArray(raw.results) ? raw.results : [];
  return results
    .filter(isRecord)
    .map((item) => mapArticle(item as ApiArticle))
    .filter(isArticle);
}

/** Reads a stored list of articles; null when it is not one. */
export function parseArticles(raw: unknown): Article[] | null {
  return Array.isArray(raw) && raw.every(isArticle) ? raw : null;
}
