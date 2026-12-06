import type { ApodEntry } from "../model/Apod";
import { FIRST_APOD_DATE } from "../model/apodDates";

// Ready-to-draw values for the APOD views.

export type DayView = {
  date: string;
  /** Day of the month. */
  label: string;
  isToday: boolean;
  selected: boolean;
  disabled: boolean;
};

export function dayView(
  date: string,
  selected: string,
  today: string,
): DayView {
  return {
    date,
    label: `${Number(date.slice(8))}`,
    isToday: date === today,
    selected: date === selected,
    disabled: date < FIRST_APOD_DATE || date > today,
  };
}

export function weekStripView(
  days: readonly string[],
  selected: string,
  today: string,
) {
  return {
    days: days.map((date) => dayView(date, selected, today)),
    monthTitle: new Date(`${selected}T12:00:00Z`).toLocaleDateString("en-US", {
      month: "long",
      year: "numeric",
      timeZone: "UTC",
    }),
    previousDisabled: selected <= FIRST_APOD_DATE,
    nextDisabled: selected >= today,
  };
}

export const ARCHIVE_NOTE = `Archive begins ${FIRST_APOD_DATE}`;

export type ViewerView = {
  key: string;
  title: string;
  uri: string;
  fallbackUri: string | null;
};

/** Only pictures open full screen; null otherwise. */
export function viewerView(entry: ApodEntry): ViewerView | null {
  if (entry.kind !== "image") return null;
  const uri = entry.hdUrl ?? entry.imageUrl;
  if (!uri) return null;
  return {
    key: `${entry.date}-${uri}`,
    title: entry.title,
    uri,
    fallbackUri: entry.imageUrl,
  };
}

export type HeroView = {
  key: string;
  title: string;
  byline: string;
  imageUri: string | null;
  canExpand: boolean;
  isVideo: boolean;
};

export function heroView(entry: ApodEntry): HeroView {
  const imageUri =
    entry.kind === "image"
      ? (entry.imageUrl ?? entry.hdUrl)
      : (entry.thumbnailUrl ?? entry.imageUrl);
  return {
    key: `${entry.date}-${imageUri}`,
    title: entry.title,
    byline: `${entry.date} · ${entry.copyright ?? "NASA / APOD"}`,
    imageUri,
    canExpand: viewerView(entry) !== null,
    isVideo: entry.kind === "video",
  };
}

export type StoryView = { explanation: string; credit: string };

export function storyView(entry: ApodEntry): StoryView {
  return {
    explanation:
      entry.explanation ||
      "NASA has not supplied an explanation for this discovery.",
    credit: `Credit: ${entry.copyright ?? "NASA / APOD"}`,
  };
}

export type CardView = {
  key: string;
  date: string;
  title: string;
  imageUri: string | null;
};

/** For archive days and saved pictures: the small picture is preferred. */
export function cardView(
  item: Pick<ApodEntry, "date" | "title" | "thumbnailUrl" | "imageUrl">,
): CardView {
  const imageUri = item.thumbnailUrl ?? item.imageUrl;
  return {
    key: `${item.date}-${imageUri}`,
    date: item.date,
    title: item.title,
    imageUri,
  };
}

export const savedText = (count: number) =>
  `${count} ${count === 1 ? "discovery" : "discoveries"}`;

export const footnoteText = (demoKey: boolean) =>
  demoKey
    ? "Images: NASA Astronomy Picture of the Day. Adding a NASA API key avoids rate limits."
    : "Images: NASA Astronomy Picture of the Day";
