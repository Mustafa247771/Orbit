import {
  createEventInCalendarAsync,
  requestCalendarPermissionsAsync,
} from "expo-calendar/legacy";

import type { Launch } from "./Launch";

const HOUR_MS = 3_600_000;

/** Open the OS calendar editor. The user confirms the event before saving. */
export async function addLaunchToCalendar(launch: Launch) {
  const startDate = new Date(launch.net);
  if (!Number.isFinite(startDate.getTime()))
    throw new Error("The launch has no valid scheduled time.");
  const permission = await requestCalendarPermissionsAsync();
  if (!permission.granted)
    throw new Error("Allow Orbit to access Calendar in your device settings.");
  const windowEnd = Date.parse(launch.windowEnd);
  const minimumEnd = startDate.getTime() + HOUR_MS;
  await createEventInCalendarAsync({
    title: `Rocket launch: ${launch.name}`,
    startDate,
    endDate: new Date(
      Number.isFinite(windowEnd) ? Math.max(minimumEnd, windowEnd) : minimumEnd,
    ),
    location: `${launch.pad}, ${launch.location}`,
    notes: `${launch.mission}\n${launch.description}\nScheduled launches can be delayed. Confirm before travel.`,
    alarms: [{ relativeOffset: -60 }],
  });
}
