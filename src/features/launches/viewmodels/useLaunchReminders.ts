import { useEffect, useState } from "react";

import {
  notificationsAllowed,
  requestNotificationAccess,
} from "@/core/notifications/NotificationService";
import { useAuthSession } from "@/features/auth/viewmodels/AuthProvider";
import { useAccountProfile } from "@/features/profile/viewmodels/ProfileProvider";
import type { Launch } from "../model/Launch";
import { syncLaunchNotifications } from "../model/LaunchNotifications";

// One question per app run, however often the screen is opened.
let refusal: { blocked: boolean } | null = null;

/**
 * While the Launches screen is open: asks for notification permission once, and
 * reschedules the reminders whenever a newly loaded list or the settings change.
 */
export function useLaunchReminders(launches: readonly Launch[] | null) {
  const auth = useAuthSession();
  const uid = auth.user?.uid ?? null;
  const { profile, loading, loadFailed } = useAccountProfile();
  // Signed out or still loading: NotificationSync owns cancelling then. After a
  // failed load the settings are only defaults, so nothing is rescheduled.
  const settings = auth.ready && uid && !loading && !loadFailed ? profile?.settings : undefined;
  const wanted = settings?.notifications.launchReminders;
  const dailyPicture = settings?.notifications.dailyPicture ?? false;
  const leadMinutes = settings?.leadMinutes ?? 0;
  const [refused, setRefused] = useState<{ blocked: boolean } | null>(null);

  useEffect(() => {
    if (wanted === undefined || !launches) return;
    let active = true;

    async function run(list: readonly Launch[], launchReminders: boolean) {
      let allowed = await notificationsAllowed();
      if (!allowed && launchReminders && !refusal) {
        // Set before awaiting, so a second run cannot ask again.
        refusal = { blocked: false };
        const access = await requestNotificationAccess();
        allowed = access.allowed;
        refusal = { blocked: access.blocked };
      }
      if (!active) return;
      setRefused(launchReminders && !allowed ? refusal : null);
      await syncLaunchNotifications({ launchReminders, dailyPicture, leadMinutes }, list);
    }

    // A build without notifications, or a failed schedule: the next load retries.
    run(launches, wanted).catch(() => undefined);
    return () => {
      active = false;
    };
  }, [launches, wanted, dailyPicture, leadMinutes]);

  return {
    notice: refused
      ? "Launch reminders are off until Orbit may send notifications."
      : null,
    blocked: refused?.blocked ?? false,
  };
}
