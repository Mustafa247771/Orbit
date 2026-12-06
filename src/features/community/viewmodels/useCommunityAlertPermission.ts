import { useEffect } from "react";

import {
  notificationsAllowed,
  requestNotificationAccess,
} from "@/core/notifications/NotificationService";
import { useAccountProfile } from "@/features/profile/viewmodels/ProfileProvider";

// One question per app run, however often the screen is opened.
let asked = false;

async function ask() {
  try {
    if (asked || (await notificationsAllowed())) return;
    // Checked again: another visit may have asked while this one was waiting.
    if (asked) return;
    asked = true;
    await requestNotificationAccess();
  } catch {
    // This build has no notifications.
  }
}

/** The community alert switches are on by default, so ask for permission here. */
export function useCommunityAlertPermission(signedIn: boolean) {
  const switches = useAccountProfile().profile?.settings.notifications;
  const wanted =
    signedIn &&
    switches !== undefined &&
    (switches.communityLikes || switches.communityComments || switches.communityFollows);

  useEffect(() => {
    if (wanted) void ask();
  }, [wanted]);
}
