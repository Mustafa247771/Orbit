const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
const WEEK = 7 * DAY;

export type TimeAgoStyle = "compact" | "relative";

/**
 * How long ago `timestamp` was, in whole (floored) units: "just now", then
 * "5m" (compact) or "5m ago" (relative) up to weeks. From four weeks on it shows
 * the date instead. Future timestamps read as "just now".
 */
export function timeAgo(
  timestamp: string | number,
  now: number,
  style: TimeAgoStyle = "relative",
): string {
  const at = new Date(timestamp).getTime();
  if (!Number.isFinite(at)) return "";

  const age = Math.max(0, now - at);
  const suffix = style === "relative" ? " ago" : "";

  if (age < MINUTE) return "just now";
  if (age < HOUR) return `${Math.floor(age / MINUTE)}m${suffix}`;
  if (age < DAY) return `${Math.floor(age / HOUR)}h${suffix}`;
  if (age < WEEK) return `${Math.floor(age / DAY)}d${suffix}`;
  if (age < 4 * WEEK) return `${Math.floor(age / WEEK)}w${suffix}`;
  return new Date(at).toLocaleDateString([], { day: "numeric", month: "short" });
}
