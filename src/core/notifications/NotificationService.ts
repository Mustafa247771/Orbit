import {
  AndroidImportance,
  cancelScheduledNotificationAsync,
  getAllScheduledNotificationsAsync,
  getPermissionsAsync,
  IosAuthorizationStatus,
  requestPermissionsAsync,
  SchedulableTriggerInputTypes,
  scheduleNotificationAsync,
  setNotificationChannelAsync,
  setNotificationHandler,
  type NotificationPermissionsStatus,
} from "expo-notifications";
import { Platform } from "react-native";

import { enqueueByKey } from "@/core/async/keyedQueue";

// Feature-agnostic local reminders. Each feature owns an identifier prefix and
// maps its data to Reminder items.
//
// cancelByPrefix, scheduleReminders and scheduleDailyReminder change native
// state without queueing: call them inside enqueueNotificationUpdate, which
// keeps every writer in one order (so a sign-out cancellation runs after an
// in-flight schedule). Never call enqueueNotificationUpdate from inside a task:
// it would wait on itself.

const CHANNEL_ID = "orbit-reminders";

export type ReminderContent = { title: string; body: string; href: string };
export type Reminder = ReminderContent & { id: string; at: Date };
export type DailyReminder = ReminderContent & { id: string; hour: number; minute: number };

setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

async function prepareChannel(): Promise<void> {
  if (Platform.OS === "android") {
    await setNotificationChannelAsync(CHANNEL_ID, {
      name: "Orbit reminders",
      importance: AndroidImportance.HIGH,
      // No `sound` here: on a channel it names a bundled file; omitted, Android plays its default sound.
    });
  }
}

function isAllowed(permission: NotificationPermissionsStatus): boolean {
  return permission.ios
    ? [
        IosAuthorizationStatus.AUTHORIZED,
        IosAuthorizationStatus.PROVISIONAL,
        IosAuthorizationStatus.EPHEMERAL,
      ].includes(permission.ios.status)
    : permission.granted;
}

/** Whether reminders can show now; never prompts. */
export async function notificationsAllowed(): Promise<boolean> {
  return isAllowed(await getPermissionsAsync());
}

export type NotificationAccess = {
  allowed: boolean;
  /** Refused and the system will not ask again: only the Settings app can allow it. */
  blocked: boolean;
};

/** The same answer as requestNotificationAccess, without ever prompting. */
export async function notificationAccess(): Promise<NotificationAccess> {
  const permission = await getPermissionsAsync();
  const allowed = isAllowed(permission);
  return { allowed, blocked: !allowed && !permission.canAskAgain };
}

/** Prompts for permission when it can still be asked; resolves whether reminders may show. */
export async function requestNotificationAccess(): Promise<NotificationAccess> {
  await prepareChannel();
  let permission = await getPermissionsAsync();
  if (!isAllowed(permission) && permission.canAskAgain) {
    permission = await requestPermissionsAsync({
      ios: { allowAlert: true, allowSound: true, allowBadge: false },
    });
  }
  const allowed = isAllowed(permission);
  return { allowed, blocked: !allowed && !permission.canAskAgain };
}

export function enqueueNotificationUpdate(task: () => Promise<void>): Promise<void> {
  return enqueueByKey("notifications", task);
}

const content = ({ title, body, href }: ReminderContent) => ({
  title,
  body,
  sound: "default",
  data: { href },
});

/** Shows a notification now, once. Call it inside enqueueNotificationUpdate. */
export async function presentNotification(item: ReminderContent & { id: string }): Promise<void> {
  await prepareChannel();
  await scheduleNotificationAsync({
    identifier: item.id,
    content: content(item),
    trigger: { channelId: CHANNEL_ID },
  });
}

/** Cancels every scheduled reminder whose identifier starts with one of the prefixes. */
export async function cancelByPrefix(...prefixes: string[]): Promise<void> {
  for (const { identifier } of await getAllScheduledNotificationsAsync()) {
    if (prefixes.some((prefix) => identifier.startsWith(prefix))) {
      await cancelScheduledNotificationAsync(identifier);
    }
  }
}

/**
 * Replaces the reminders under `prefix` with the future `items` (identifier
 * `${prefix}${id}`). Without permission it only cancels.
 */
export async function scheduleReminders(prefix: string, items: readonly Reminder[]): Promise<void> {
  await cancelByPrefix(prefix);
  const now = Date.now();
  const future = items.filter((item) => item.at.getTime() > now);
  if (future.length === 0 || !(await notificationsAllowed())) return;

  await prepareChannel();
  for (const item of future) {
    await scheduleNotificationAsync({
      identifier: `${prefix}${item.id}`,
      content: content(item),
      trigger: { type: SchedulableTriggerInputTypes.DATE, date: item.at, channelId: CHANNEL_ID },
    });
  }
}

/** Replaces the repeating daily reminder `id`. Without permission it only cancels. */
export async function scheduleDailyReminder(reminder: DailyReminder): Promise<void> {
  await cancelByPrefix(reminder.id);
  if (!(await notificationsAllowed())) return;

  await prepareChannel();
  await scheduleNotificationAsync({
    identifier: reminder.id,
    content: content(reminder),
    trigger: {
      type: SchedulableTriggerInputTypes.DAILY,
      hour: reminder.hour,
      minute: reminder.minute,
      channelId: CHANNEL_ID,
    },
  });
}
