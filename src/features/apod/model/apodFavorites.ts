import { isRecord } from "@/core/validation/guards";
import { APOD_KINDS, nonEmptyString, type ApodEntry, type ApodKind } from "./Apod";
import { isValidIsoDate } from "./apodDates";

export type ApodFavorite = {
  date: string;
  title: string;
  kind: ApodKind;
  thumbnailUrl: string | null;
  imageUrl: string | null;
  savedAt: number;
};

export const MAX_FAVORITES = 200;

export function toFavorite(entry: ApodEntry, now: number): ApodFavorite {
  return {
    date: entry.date,
    title: entry.title,
    kind: entry.kind,
    thumbnailUrl: entry.thumbnailUrl,
    imageUrl: entry.imageUrl,
    savedAt: now,
  };
}

// Newest saved first, trimmed to the cap.
function tidy(list: ApodFavorite[]): ApodFavorite[] {
  return [...list]
    .sort((a, b) => b.savedAt - a.savedAt)
    .slice(0, MAX_FAVORITES);
}

function parseFavorite(item: unknown): ApodFavorite | null {
  if (!isRecord(item)) return null;
  const kind = APOD_KINDS.find((k) => k === item.kind);
  if (typeof item.date !== "string" || !isValidIsoDate(item.date)) return null;
  if (typeof item.title !== "string" || item.title.length === 0 || !kind)
    return null;
  if (typeof item.savedAt !== "number" || !Number.isFinite(item.savedAt))
    return null;
  return {
    date: item.date,
    title: item.title,
    kind,
    thumbnailUrl: nonEmptyString(item.thumbnailUrl),
    imageUrl: nonEmptyString(item.imageUrl),
    savedAt: item.savedAt,
  };
}

// Tolerant: invalid items are dropped; duplicates keep the most recently saved copy.
export function parseFavorites(raw: unknown): ApodFavorite[] {
  if (!Array.isArray(raw)) return [];
  const byDate = new Map<string, ApodFavorite>();
  for (const value of raw) {
    const favorite = parseFavorite(value);
    if (!favorite) continue;
    const existing = byDate.get(favorite.date);
    if (!existing || favorite.savedAt > existing.savedAt)
      byDate.set(favorite.date, favorite);
  }
  return tidy([...byDate.values()]);
}
