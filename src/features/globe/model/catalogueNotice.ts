import type { CatalogueSnapshot } from "@/core/satellites/catalogueTypes";

const UPDATE_PAUSED = " · update paused";

/**
 * A failure or warning blocks the screen with a card only when there is no
 * catalogue to show. With cached satellites on screen it only marks the status
 * line, because background retries keep running on their own.
 */
export function catalogueNotice({ catalogue, error }: CatalogueSnapshot) {
  const message = error ?? catalogue?.warning ?? null;
  if (!message) return { card: null, statusSuffix: "" };
  return catalogue
    ? { card: null, statusSuffix: UPDATE_PAUSED }
    : { card: message, statusSuffix: "" };
}
