import { useBlockableError } from "@/viewmodels/useBlockableError";
import { requestNotificationAccess } from "@/core/notifications/NotificationService";
import {
  DEFAULT_ACCOUNT_SETTINGS,
  PROFILE_NOT_READY,
  type NotificationSettings,
} from "../model/Profile";
import { useAccountProfile } from "./ProfileProvider";

const PERMISSION_OFF =
  "Notifications are turned off for Orbit. Allow them in your phone's Settings.";
const PERMISSION_UNKNOWN =
  "Saved, but this build could not check notification permission, so reminders may not show.";

export function useNotificationSettings() {
  const { profile, updateSettings } = useAccountProfile();
  const settings = profile?.settings.notifications ?? DEFAULT_ACCOUNT_SETTINGS.notifications;
  const { message: error, blocked: errorBlocked, show: setError } = useBlockableError();

  async function toggle(key: keyof NotificationSettings, value: boolean) {
    if (!profile) {
      setError(PROFILE_NOT_READY);
      return;
    }

    setError(null);
    try {
      const access = value ? await requestNotificationAccess() : { allowed: true, blocked: false };
      // The switch is the account's choice; this phone's refusal is only reported.
      updateSettings({ notifications: { [key]: value } });
      if (!access.allowed) setError(PERMISSION_OFF, access.blocked);
    } catch {
      // The choice is still saved: delivery re-checks permission before anything is shown.
      updateSettings({ notifications: { [key]: value } });
      setError(PERMISSION_UNKNOWN);
    }
  }

  return { settings, toggle, error, errorBlocked };
}
