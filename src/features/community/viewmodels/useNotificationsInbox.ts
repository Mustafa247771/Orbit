import { useState } from "react";

import { timeAgo } from "@/core/time/timeAgo";
import type { NotificationView } from "../model/communityViews";
import { notificationText } from "../model/notificationTypes";
import { useCommunityNotifications } from "./CommunityNotificationsProvider";

/** The notifications sheet: opening leaves the unread dots, closing reads everything. */
export function useNotificationsInbox(now: number) {
  const inbox = useCommunityNotifications();
  const [visible, setVisible] = useState(false);

  const items: NotificationView[] = inbox.items.map((item) => ({
    ...item,
    text: notificationText(item),
    ago: timeAgo(item.createdAt, now),
  }));

  return {
    visible,
    items,
    unreadCount: inbox.unreadCount,
    loading: inbox.loading,
    error: inbox.error,
    open: () => setVisible(true),
    close: () => {
      setVisible(false);
      inbox.markAllRead();
    },
    markAllRead: inbox.markAllRead,
    clear: (id: string) => inbox.clear([id]),
    clearAll: inbox.clearAll,
  };
}
