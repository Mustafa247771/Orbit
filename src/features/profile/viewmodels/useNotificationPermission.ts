import { useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { AppState } from "react-native";

import {
  notificationAccess,
  type NotificationAccess,
} from "@/core/notifications/NotificationService";
import type { NotificationSettings } from "../model/Profile";

const BLOCKED =
  "This phone is blocking Orbit's notifications, so none will show here. Your switches are kept for your account.";
const NOT_ASKED =
  "This phone has not allowed Orbit's notifications yet. Turn a switch off and on again to allow them.";

/**
 * What to tell the observer when switches are on but this phone shows nothing.
 * Never prompts; checked again on return (e.g. from the phone's Settings) and after
 * a switch changes, which may just have granted the permission.
 */
export function useNotificationPermission(switches: NotificationSettings) {
  const [access, setAccess] = useState<NotificationAccess | null>(null);
  const anySwitchOn = Object.values(switches).some(Boolean);
  const choices = JSON.stringify(switches);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      const check = () => {
        notificationAccess().then(
          (next) => {
            if (active) setAccess(next);
          },
          // A build without notifications: say nothing.
          () => undefined,
        );
      };
      check();
      const subscription = AppState.addEventListener("change", (state) => {
        if (state === "active") check();
      });
      return () => {
        active = false;
        subscription.remove();
      };
      // eslint-disable-next-line react-hooks/exhaustive-deps -- check again after a change
    }, [choices]),
  );

  const silent = anySwitchOn && access !== null && !access.allowed;

  return {
    notice: silent ? (access.blocked ? BLOCKED : NOT_ASKED) : null,
    blocked: silent && access.blocked,
  };
}
