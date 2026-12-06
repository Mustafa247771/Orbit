import { useEffect } from "react";

import {
  notificationsAllowed,
  requestNotificationAccess,
} from "@/core/notifications/NotificationService";
import { syncLaunchNotifications } from "@/features/launches/model/LaunchNotifications";
import { getUpcomingLaunches } from "@/features/launches/model/LaunchService";
import { useAccountProfile } from "@/features/profile/viewmodels/ProfileProvider";

// One question per app run, however often the screen is opened.
let asked = false;

async function askAndSchedule(launchReminders: boolean, leadMinutes: number) {
  try {
    // Already allowed means NotificationSync has scheduled the reminder.
    if (asked || (await notificationsAllowed())) return;
    // Checked again: another visit may have asked while this one was waiting.
    if (asked) return;
    asked = true;
    if (!(await requestNotificationAccess()).allowed) return;
    // Launch reminders were waiting for the same permission. null (list not
    // available) keeps whatever is already scheduled.
    const launches = launchReminders
      ? await getUpcomingLaunches().then(
          (result) => result.launches,
          () => null,
        )
      : null;
    await syncLaunchNotifications(
      { launchReminders, dailyPicture: true, leadMinutes },
      launches,
    );
  } catch {
    // This build has no notifications.
  }
}

/** The "picture each morning" switch is on by default, so ask for permission here. */
export function useDailyPictureReminder() {
  const { profile, loadFailed } = useAccountProfile();
  // After a failed load the settings are only defaults, so nothing is scheduled.
  const settings = loadFailed ? undefined : profile?.settings;
  const wanted = settings?.notifications.dailyPicture ?? false;
  const launchReminders = settings?.notifications.launchReminders ?? false;
  const leadMinutes = settings?.leadMinutes ?? 0;

  useEffect(() => {
    if (wanted) void askAndSchedule(launchReminders, leadMinutes);
  }, [wanted, launchReminders, leadMinutes]);
}
