import {
  createEventInCalendarAsync,
  requestCalendarPermissionsAsync,
} from "expo-calendar/legacy";
import { Platform } from "react-native";

import type { Launch } from "./Launch";

const HOUR_MS = 3_600_000;

/** Android's calendar editor accepts no reminder, so the alarm below is dropped there. */
export const calendarKeepsAlarm = () => Platform.OS === "ios";

export class CalendarAccessError extends Error {
  /** The system will not ask again: only the Settings app can allow it. */
  readonly blocked: boolean;

  constructor(blocked: boolean) {
    super("Allow Orbit to access Calendar to add this launch.");
    this.name = "CalendarAccessError";
    this.blocked = blocked;
  }
}

/** The system editor needs no permission, except on iOS before 17. */
async function ensureEditorAccess() {
  if (Platform.OS !== "ios" || parseInt(String(Platform.Version), 10) >= 17) return;
  const permission = await requestCalendarPermissionsAsync();
  if (!permission.granted) throw new CalendarAccessError(!permission.canAskAgain);
}

/** Open the OS calendar editor. The user confirms the event before saving. */
export async function addLaunchToCalendar(launch: Launch) {
  const startDate = new Date(launch.net);
  if (launch.precision === "day" || launch.precision === "rough")
    throw new Error("This launch has no confirmed time yet.");
  if (!Number.isFinite(startDate.getTime()))
    throw new Error("The launch has no valid scheduled time.");
  await ensureEditorAccess();
  const windowEnd = Date.parse(launch.windowEnd);
  const minimumEnd = startDate.getTime() + HOUR_MS;
  const approximate =
    launch.precision === "hour" ? "The start time is only accurate to the hour.\n" : "";
  await createEventInCalendarAsync({
    title: `Rocket launch: ${launch.name}`,
    startDate,
    endDate: new Date(
      Number.isFinite(windowEnd) ? Math.max(minimumEnd, windowEnd) : minimumEnd,
    ),
    location: `${launch.pad}, ${launch.location}`,
    notes: `${launch.mission}\n${launch.description}\n${approximate}Scheduled launches can be delayed. Confirm before travel.`,
    alarms: [{ relativeOffset: -60 }],
  });
}
