import { isRecord } from "@/core/validation/guards";

/** What a library photo says about itself; null where it says nothing usable. */
export type PhotoDetails = {
  takenAt: number | null;
  coordinates: { latitude: number; longitude: number } | null;
};

// A camera clock can be a little ahead of the phone's.
const CLOCK_SLACK_MS = 5 * 60_000;

/** Reads "YYYY-MM-DD HH:MM" (also EXIF's "YYYY:MM:DD HH:MM:SS") as local time. */
export function parseLocalDateTime(text: string): number | null {
  const match = /^\s*(\d{4})[-:](\d{2})[-:](\d{2})[ T](\d{1,2}):(\d{2})(?::\d{2})?\s*$/.exec(
    text,
  );
  if (!match) return null;
  const [year, month, day, hour, minute] = match.slice(1).map(Number);
  if (year < 1990 || hour > 23 || minute > 59) return null;
  const date = new Date(year, month - 1, day, hour, minute);
  // Date rolls 31 February into March; such a date was never real.
  return date.getMonth() === month - 1 && date.getDate() === day ? date.getTime() : null;
}

/** Why a typed observation time cannot be used, or null. */
export function observedProblem(text: string, now: number): string | null {
  const at = parseLocalDateTime(text);
  if (at === null) return "Use the form YYYY-MM-DD HH:MM.";
  return at > now + CLOCK_SLACK_MS ? "The time cannot be in the future." : null;
}

function signed(value: unknown, ref: unknown, negative: "S" | "W"): number | null {
  if (typeof value !== "number" || !Number.isFinite(value)) return null;
  if (ref !== "N" && ref !== "S" && ref !== "E" && ref !== "W") return value;
  return ref === negative ? -Math.abs(value) : Math.abs(value);
}

export function photoDetails(
  exif: Record<string, unknown> | null | undefined,
  now = Date.now(),
): PhotoDetails {
  // iOS may nest the tags in groups; Android gives them flat.
  const tags: Record<string, unknown> = { ...(exif ?? {}) };
  for (const group of ["{TIFF}", "{Exif}"]) {
    const nested = exif?.[group];
    if (isRecord(nested)) Object.assign(tags, nested);
  }

  let takenAt: number | null = null;
  for (const key of ["DateTimeOriginal", "DateTimeDigitized", "DateTime"]) {
    const value = tags[key];
    const at = typeof value === "string" ? parseLocalDateTime(value) : null;
    if (at !== null && at <= now + CLOCK_SLACK_MS) {
      takenAt = at;
      break;
    }
  }

  const gps = isRecord(exif?.["{GPS}"]) ? (exif["{GPS}"] as Record<string, unknown>) : null;
  const latitude = signed(
    tags.GPSLatitude ?? gps?.Latitude,
    tags.GPSLatitudeRef ?? gps?.LatitudeRef,
    "S",
  );
  const longitude = signed(
    tags.GPSLongitude ?? gps?.Longitude,
    tags.GPSLongitudeRef ?? gps?.LongitudeRef,
    "W",
  );
  // 0,0 is what a stripped position looks like.
  const usable =
    latitude !== null &&
    longitude !== null &&
    Math.abs(latitude) <= 90 &&
    Math.abs(longitude) <= 180 &&
    (latitude !== 0 || longitude !== 0);

  return { takenAt, coordinates: usable ? { latitude, longitude } : null };
}
