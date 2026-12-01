import type { Article } from "./Article";

// The API has no topics, so chips filter the loaded stories by whole words.
export const CATEGORIES = [
  { id: "all", label: "All", pattern: null },
  { id: "launches", label: "Launches", pattern: /\b(launch\w*|rockets?|boosters?)\b/i },
  {
    id: "station",
    label: "Station",
    pattern: /\b(iss|space station|spacewalks?)\b/i,
  },
  { id: "moon", label: "Moon", pattern: /\b(moon|lunar|artemis)\b/i },
  { id: "mars", label: "Mars", pattern: /\b(mars|martian)\b/i },
  {
    id: "science",
    label: "Science",
    pattern: /\b(telescopes?|galax(y|ies)|nebula\w*|exoplanets?|asteroids?)\b/i,
  },
] as const;

export type CategoryId = (typeof CATEGORIES)[number]["id"];

export function matchesCategory(
  article: Pick<Article, "title" | "summary">,
  id: CategoryId,
): boolean {
  const pattern = CATEGORIES.find((category) => category.id === id)?.pattern;
  return pattern ? pattern.test(`${article.title} ${article.summary}`) : true;
}
