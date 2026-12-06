// Every string the Launches views show is built here, from the model's launch.

import {
  formatDateTime,
  formatTime,
  pad2,
  splitDuration,
} from "@/core/time/format";
import type { Launch } from "../model/Launch";

export type LaunchView = {
  id: string;
  name: string;
  imageUrl: string | null;
  imageCredit: string | null;
  status: string;
  statusAbbreviation: string;
  provider: string;
  location: string;
  missionType: string;
  description: string;
  /** "Next launch · SpaceX" */
  eyebrow: string;
  /** "Falcon 9 · Vandenberg" */
  rocketLine: string;
  /** "SpaceX · Falcon 9" */
  providerLine: string;
  /** "SLC-4E · Vandenberg" */
  siteLine: string;
  dateTop: string;
  dateMain: string;
  dateBottom: string;
  target: string;
  /** Null when no countdown can honestly be shown; `countdownNote` says why. */
  countdownSeconds: number | null;
  countdownNote: string | null;
  timing: string;
  webcastLive: boolean;
  accessibilityLabel: string;
  canAddToCalendar: boolean;
  calendarNote: string;
};

type DateParts = Pick<LaunchView, "dateTop" | "dateMain" | "dateBottom" | "target">;
type Timing = Pick<LaunchView, "countdownSeconds" | "countdownNote" | "timing">;

// A date without a time is read in UTC, so a placeholder cannot slide to another day.
const utc = (at: number, options: Intl.DateTimeFormatOptions) =>
  new Date(at).toLocaleDateString([], { ...options, timeZone: "UTC" });

function roughTarget(code: string, at: number): string {
  const year = new Date(at).getUTCFullYear();
  if (code === "M") return `Expected ${utc(at, { month: "long", year: "numeric" })}`;
  if (code === "WK") return `Expected week of ${utc(at, { month: "short", day: "numeric" })}`;
  if (/^Q[1-4]$/.test(code)) return `Expected ${code} ${year}`;
  if (code === "H1") return `Expected first half of ${year}`;
  if (code === "H2") return `Expected second half of ${year}`;
  if (code === "Y") return `Expected in ${year}`;
  if (code === "FY") return `Expected in fiscal year ${year}`;
  return "Date to be decided";
}

function dateParts({ precision, precisionCode }: Launch, at: number): DateParts {
  if (precision === "rough") {
    const top = /^(M|WK)$/.test(precisionCode)
      ? utc(at, { month: "short" })
      : /^(Q[1-4]|H[12])$/.test(precisionCode)
        ? precisionCode
        : "Date";
    return {
      dateTop: top,
      dateMain: "TBD",
      dateBottom: String(new Date(at).getUTCFullYear()),
      target: roughTarget(precisionCode, at),
    };
  }
  if (precision === "day") {
    return {
      dateTop: utc(at, { month: "short" }),
      dateMain: String(new Date(at).getUTCDate()),
      dateBottom: "Time TBC",
      target: `${utc(at, { month: "short", day: "numeric" })} · time TBC`,
    };
  }
  const approximate = precision === "hour";
  return {
    dateTop: new Date(at).toLocaleDateString([], { month: "short" }),
    dateMain: String(new Date(at).getDate()),
    dateBottom: approximate ? `≈ ${formatTime(at)}` : formatTime(at),
    target: approximate ? `About ${formatDateTime(at)}` : formatDateTime(at),
  };
}

function timingOf({ precision }: Launch, at: number, now: number): Timing {
  const none = (countdownNote: string, timing: string) => ({
    countdownSeconds: null,
    countdownNote,
    timing,
  });
  if (precision === "rough") {
    return none("Launch date not confirmed yet", "Date to be confirmed");
  }
  if (precision === "day") {
    return none("Liftoff time not confirmed yet", "Time to be confirmed");
  }

  const passed = at <= now;
  const seconds = Math.floor(Math.abs(at - now) / 1000);
  const { days, hours, minutes } = splitDuration(seconds);
  if (precision === "hour") {
    if (passed) {
      return none(
        "Expected liftoff time reached. Pull down to check the result.",
        "Awaiting result",
      );
    }
    const left =
      days > 0 ? `${days}d ${hours}h` : hours > 0 ? `${hours}h` : "less than 1h";
    return none(`About ${left} to go · exact time not confirmed`, `In about ${left}`);
  }
  if (passed) {
    return none(
      "Liftoff time reached. Pull down to check the result.",
      `T+ ${Math.floor(seconds / 60)}m`,
    );
  }
  return {
    countdownSeconds: seconds,
    countdownNote: null,
    timing: `T− ${days}d ${pad2(hours)}h ${pad2(minutes)}m`,
  };
}

export function launchView(
  launch: Launch,
  now: number,
  calendarKeepsAlarm: boolean,
): LaunchView {
  const at = Date.parse(launch.net);
  const timed = launch.precision === "exact" || launch.precision === "hour";
  const passed = timed && at <= now;
  const canAddToCalendar = timed && !passed;

  return {
    id: launch.id,
    name: launch.name,
    imageUrl: launch.imageUrl,
    imageCredit: launch.imageCredit ? `Image: ${launch.imageCredit}` : null,
    status: launch.status,
    statusAbbreviation: launch.statusAbbreviation,
    provider: launch.provider,
    location: launch.location,
    missionType: launch.missionType,
    description: launch.description,
    eyebrow: `${passed ? "Liftoff time passed" : "Next launch"} · ${launch.provider}`,
    rocketLine: `${launch.rocket} · ${launch.location}`,
    providerLine: `${launch.provider} · ${launch.rocket}`,
    siteLine: `${launch.pad} · ${launch.location}`,
    ...dateParts(launch, at),
    ...timingOf(launch, at, now),
    webcastLive: launch.webcastLive,
    accessibilityLabel: `Show launch details for ${launch.name}`,
    canAddToCalendar,
    calendarNote: !canAddToCalendar
      ? passed
        ? "This launch time has already passed."
        : "You can add this launch once its time is confirmed."
      : calendarKeepsAlarm
        ? "The event includes a reminder 1 hour before."
        : "Your calendar opens without a reminder. Add one before saving.",
  };
}

export type SourceTag = { label: string; tone: "accent" | "gold" };

export const sourceTag = (fetchedAt: number, failed: boolean): SourceTag =>
  failed
    ? { label: "Saved copy", tone: "gold" }
    : { label: `Updated ${formatTime(fetchedAt)}`, tone: "accent" };

export const savedCopyNotice = (reason: string, fetchedAt: number) =>
  `${reason} Showing data saved ${formatDateTime(fetchedAt)}.`;

export const upcomingTitle = (count: number) => `Upcoming · ${count} scheduled`;
