import {
  cancelByPrefix,
  enqueueNotificationUpdate,
  notificationsAllowed,
  scheduleDailyReminder,
  scheduleReminders,
  type Reminder,
} from "@/core/notifications/NotificationService";
import type { Launch } from "./Launch";

/** Covers launch reminders and the daily picture reminder. */
export const LAUNCH_NOTIFICATION_PREFIX = "orbit:notifications:";
const LAUNCH_PREFIX = `${LAUNCH_NOTIFICATION_PREFIX}launch:`;
const DAILY_PICTURE_ID = `${LAUNCH_NOTIFICATION_PREFIX}daily-picture`;
const MAX_LAUNCH_REMINDERS = 10;

export type LaunchNotificationSettings = {
  launchReminders: boolean;
  dailyPicture: boolean;
  leadMinutes: number;
};

/** Reminders `leadMinutes` before the soonest future launches. */
export function launchReminders(
  launches: readonly Launch[],
  leadMinutes: number,
  now = Date.now(),
): Reminder[] {
  // Only a time confirmed to the minute can honestly say "in N minutes".
  return launches
    .filter((launch) => launch.precision === "exact")
    .map((launch) => ({ launch, at: Date.parse(launch.net) - leadMinutes * 60_000 }))
    .filter(({ at }) => at > now)
    .sort((a, b) => a.at - b.at)
    .slice(0, MAX_LAUNCH_REMINDERS)
    .map(({ launch, at }) => ({
      id: launch.id,
      at: new Date(at),
      title: "Upcoming launch",
      body: `${launch.name || launch.mission} launches in ${leadMinutes} minutes.`,
      href: `/launches?id=${launch.id}`,
    }));
}

/** Pass `launches` as null when the list could not be loaded: existing launch reminders are kept. */
export function syncLaunchNotifications(
  settings: LaunchNotificationSettings,
  launches: readonly Launch[] | null,
): Promise<void> {
  return enqueueNotificationUpdate(async () => {
    if (settings.dailyPicture) {
      await scheduleDailyReminder({
        id: DAILY_PICTURE_ID,
        hour: 9,
        minute: 0,
        title: "Today's space picture is ready",
        body: "Open Orbit to view today's NASA space picture.",
        href: "/apod",
      });
    } else {
      await cancelByPrefix(DAILY_PICTURE_ID);
    }

    if (!settings.launchReminders) {
      await cancelByPrefix(LAUNCH_PREFIX);
    } else if (launches !== null) {
      await scheduleReminders(LAUNCH_PREFIX, launchReminders(launches, settings.leadMinutes));
    } else if (!(await notificationsAllowed())) {
      // Offline keeps the scheduled launch reminders, unless notifications were turned off.
      await cancelByPrefix(LAUNCH_PREFIX);
    }
  });
}
