import { lengthProblem } from "@/core/validation/length";

export const OBSERVER_SEARCH_MIN = 2;
export const OBSERVER_SEARCH_MAX = 40;

export function validateObserverSearch(query: string): string | null {
  return lengthProblem(query, {
    min: OBSERVER_SEARCH_MIN,
    max: OBSERVER_SEARCH_MAX,
    subject: "A search",
  });
}
