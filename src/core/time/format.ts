// Display formats use the device locale ([]); only data keys (APOD ISO dates)
// pin a locale.

export type Duration = { days: number; hours: number; minutes: number; seconds: number };

export function pad2(value: number): string {
  return String(value).padStart(2, "0");
}

/** Whole days, hours, minutes and seconds; negative or unreadable input is zero. */
export function splitDuration(totalSeconds: number): Duration {
  const total = Number.isFinite(totalSeconds) ? Math.max(0, Math.floor(totalSeconds)) : 0;

  return {
    days: Math.floor(total / 86_400),
    hours: Math.floor((total % 86_400) / 3_600),
    minutes: Math.floor((total % 3_600) / 60),
    seconds: total % 60,
  };
}

/** "9:41 PM" */
export function formatTime(ms: number): string {
  return new Date(ms).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
}

/** "Tue 12" */
export function formatDay(ms: number): string {
  return new Date(ms).toLocaleDateString([], { weekday: "short", day: "numeric" });
}

/** "Mar 12, 9:41 PM" */
export function formatDateTime(ms: number): string {
  return new Date(ms).toLocaleString([], {
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  });
}

/** "Mar 2026" */
export function formatMonthYear(isoOrMs: string | number): string {
  return new Date(isoOrMs).toLocaleDateString([], { month: "short", year: "numeric" });
}

/** "Mar 12, 2026" */
export function formatDate(isoOrMs: string | number): string {
  return new Date(isoOrMs).toLocaleDateString([], {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}
