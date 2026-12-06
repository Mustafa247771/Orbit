import type { Article } from "./Article";

// Each topic asks the API for stories whose summary mentions any of `terms`
// (a loose text match), then keeps only those that use `pattern` as whole words.
export const CATEGORIES = [
  { id: "all", label: "All", pattern: null, terms: [] },
  {
    id: "launches",
    label: "Launches",
    pattern: /\b(launch\w*|rockets?|boosters?)\b/i,
    terms: ["launch", "rocket", "booster"],
  },
  {
    id: "station",
    label: "Station",
    pattern: /\b(iss|space station|spacewalks?)\b/i,
    terms: ["space station", "spacewalk"],
  },
  {
    id: "moon",
    label: "Moon",
    pattern: /\b(moon|lunar|artemis)\b/i,
    terms: ["moon", "lunar", "artemis"],
  },
  {
    id: "mars",
    label: "Mars",
    pattern: /\b(mars|martian)\b/i,
    terms: ["mars", "martian"],
  },
  {
    id: "science",
    label: "Science",
    pattern: /\b(telescopes?|galax(y|ies)|nebula\w*|exoplanets?|asteroids?)\b/i,
    terms: ["telescope", "galaxy", "galaxies", "nebula", "exoplanet", "asteroid"],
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
