import * as Notifications from "expo-notifications";
import { router } from "expo-router";
import { useEffect, useMemo, useRef } from "react";
import { AppState } from "react-native";

import {
  cancelByPrefix,
  enqueueNotificationUpdate,
} from "@/core/notifications/NotificationService";
import {
  notificationTarget,
  type NotificationTarget,
} from "@/core/notifications/notificationTarget";
import { useAuthSession } from "@/features/auth/viewmodels/AuthProvider";
import type { Launch } from "@/features/launches/model/Launch";
import {
  LAUNCH_NOTIFICATION_PREFIX,
  syncLaunchNotifications,
} from "@/features/launches/model/LaunchNotifications";
import { getUpcomingLaunches } from "@/features/launches/model/LaunchService";
import { PASS_REMINDER_PREFIX } from "@/features/passes/model/PassNotifications";
import { syncProfilePassReminders } from "@/features/passes/model/PassReminderSync";
import { DEFAULT_ACCOUNT_SETTINGS } from "@/features/profile/model/Profile";
import { useAccountProfile } from "@/features/profile/viewmodels/ProfileProvider";

// Reminder syncs run again on the next foreground or settings change, so a
// failed run (offline, permission revoked) is dropped and the reminders already
// scheduled stay as they are.
const inBackground = (task: Promise<void>) => void task.catch(() => undefined);

const cancel = (...prefixes: string[]) =>
  enqueueNotificationUpdate(() => cancelByPrefix(...prefixes));

function usePassReminderSync() {
  const auth = useAuthSession();
  const uid = auth.user?.uid ?? null;
  const { profile, loading, loadFailed } = useAccountProfile();
  const settings = profile?.settings ?? DEFAULT_ACCOUNT_SETTINGS;
  const passAlerts = settings.notifications.passAlerts;
  const { leadMinutes, minElevation, maxCloud, observationMode } = settings;
  const locations = profile?.locations;
  // Only the fields reminders use, so unrelated profile edits do not re-predict.
  const reminderProfile = useMemo(
    () =>
      uid && locations
        ? {
            uid,
            locations,
            settings: { leadMinutes, minElevation, maxCloud, observationMode },
          }
        : null,
    [uid, locations, leadMinutes, minElevation, maxCloud, observationMode],
  );

  useEffect(() => {
    // A profile that failed to load holds defaults: keep the reminders as they are.
    if (!auth.ready || (uid && (loading || loadFailed))) return;
    if (!uid || !passAlerts || !reminderProfile) {
      inBackground(cancel(PASS_REMINDER_PREFIX));
      return;
    }

    let request = 0;
    const sync = () => {
      const current = ++request;
      inBackground(
        syncProfilePassReminders(reminderProfile, () => current === request),
      );
    };
    sync();
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") sync();
    });
    return () => {
      request += 1;
      subscription.remove();
    };
  }, [auth.ready, uid, loading, loadFailed, passAlerts, reminderProfile]);
}

function useLaunchReminderSync() {
  const auth = useAuthSession();
  const uid = auth.user?.uid ?? null;
  const { profile, loading, loadFailed } = useAccountProfile();
  const settings = profile?.settings ?? DEFAULT_ACCOUNT_SETTINGS;
  const { launchReminders, dailyPicture } = settings.notifications;
  const { leadMinutes } = settings;

  useEffect(() => {
    if (!auth.ready || (uid && (loading || loadFailed))) return;
    let request = 0;

    async function sync() {
      const current = ++request;
      if (!uid) {
        await cancel(LAUNCH_NOTIFICATION_PREFIX);
        return;
      }
      // null = launches unavailable (offline): keep existing launch reminders.
      const launches: Launch[] | null = launchReminders
        ? await getUpcomingLaunches().then(
            (result) => result.launches,
            () => null,
          )
        : [];
      if (current !== request) return;

      await syncLaunchNotifications(
        { launchReminders, dailyPicture, leadMinutes },
        launches,
      );
    }

    inBackground(sync());
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") inBackground(sync());
    });
    return () => {
      request += 1;
      subscription.remove();
    };
  }, [auth.ready, loading, loadFailed, uid, launchReminders, dailyPicture, leadMinutes]);
}

function useNotificationTap() {
  const { ready, canAccessAccount } = useAuthSession();
  const response = Notifications.useLastNotificationResponse();
  const handledKey = useRef<string | null>(null);
  const pendingHref = useRef<NotificationTarget | null>(null);

  useEffect(() => {
    if (response) {
      const key = `${response.notification.request.identifier}:${response.notification.date}`;
      if (handledKey.current !== key) {
        handledKey.current = key;
        if (
          response.actionIdentifier === Notifications.DEFAULT_ACTION_IDENTIFIER
        ) {
          pendingHref.current = notificationTarget(
            response.notification.request.content.data,
          );
        }
      }
    }
    // A tap before sign-in finishes opens its screen once the account is ready.
    if (!pendingHref.current || !ready || !canAccessAccount) return;
    const href = pendingHref.current;
    pendingHref.current = null;
    router.navigate(href);
  }, [response, ready, canAccessAccount]);
}

export function NotificationSync() {
  usePassReminderSync();
  useLaunchReminderSync();
  useNotificationTap();
  return null;
}
