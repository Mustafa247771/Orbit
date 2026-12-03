// Inbox rules shared by the provider and its tests. Keep this file free of Firebase
// and React imports so Node tests can load it.
import { errorCode } from "@/core/errors/errorCode";
import type { NotificationSettings } from "@/features/profile/model/Profile";
import { communityErrorMessage } from "./communityErrors";
import {
  notificationText,
  type CommunityNotification,
  type CommunityNotificationType,
} from "./notificationTypes";

export type CommunityAlertSettings = Pick<
  NotificationSettings,
  "communityLikes" | "communityComments" | "communityFollows"
>;

const SETTING_OF: Record<CommunityNotificationType, keyof CommunityAlertSettings> = {
  star: "communityLikes",
  comment: "communityComments",
  follow: "communityFollows",
};

/** The alerts of the kinds the user left switched on. */
export function visibleNotifications(
  items: readonly CommunityNotification[],
  settings: CommunityAlertSettings,
): CommunityNotification[] {
  return items.filter((item) => settings[SETTING_OF[item.type]]);
}

export function unreadIds(items: readonly CommunityNotification[]): string[] {
  return items.filter((item) => !item.read).map((item) => item.id);
}

export type ArrivalState = {
  /** Every alert id this session has already seen, whatever its kind or state. */
  known: ReadonlySet<string>;
  /** Newest alert of the first snapshot; later arrivals must be newer. */
  since: number;
};

/**
 * Splits a live snapshot into the unread alerts that just arrived. The first
 * snapshot (`state` null) is the inbox as it already was, so nothing in it
 * arrives. An id never arrives twice. An alert older than the first snapshot is
 * not an arrival either: the inbox holds only the newest 50, so clearing some
 * pulls older, unknown alerts into the window.
 */
export function collectArrivals(
  state: ArrivalState | null,
  items: readonly CommunityNotification[],
): { state: ArrivalState; arrivals: CommunityNotification[] } {
  const known = new Set(state?.known);
  for (const item of items) known.add(item.id);
  const since =
    state?.since ?? items.reduce((newest, item) => Math.max(newest, item.createdAt), 0);
  const arrivals = state
    ? items.filter(
        (item) => !state.known.has(item.id) && !item.read && item.createdAt > state.since,
      )
    : [];
  return { state: { known, since }, arrivals };
}

/** Identifier prefix of the local alerts; no reminder sync cancels this one. */
export const COMMUNITY_ALERT_PREFIX = "orbit:community:";

export function communityAlert(item: CommunityNotification) {
  return {
    id: `${COMMUNITY_ALERT_PREFIX}${item.id}`,
    title: "Orbit",
    body: notificationText(item),
    href: "/community",
  };
}

export const NOTIFICATIONS_NOT_SET_UP = "Notifications are not set up yet. Try again later.";

/** Until the inbox rules are published, Firestore refuses the inbox; that is not a failure to report loudly. */
export function notificationsErrorMessage(error: unknown): string {
  return errorCode(error, "firestore") === "permission-denied"
    ? NOTIFICATIONS_NOT_SET_UP
    : communityErrorMessage(error);
}
