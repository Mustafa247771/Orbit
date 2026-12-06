import { useAccountSet } from "@/viewmodels/useAccountSet";
import { parseFollowing } from "../model/following";
import type { NotificationActor } from "../model/notificationTypes";
import { notifyQuietly } from "../model/notifyQuietly";

const OPTIONS = {
  parse: parseFollowing,
  idOf: (id: string) => id,
  messages: {
    loadFailed:
      "Your following list could not be loaded. Check your connection and try again.",
    saveFailed: "Your following change could not be saved. Please try again.",
  },
};

export function useFollowing(uid: string | null, actor: NotificationActor | null) {
  const following = useAccountSet(uid, "following", OPTIONS);

  return {
    ids: following.items,
    ready: following.loaded,
    error: following.error,
    loadError: following.error === OPTIONS.messages.loadFailed ? following.error : null,
    toggle: (otherUid: string) => {
      if (otherUid === uid) return;
      const starting = !following.items.includes(otherUid);
      // Only a change the list accepted is announced; unfollowing never is.
      if (following.toggle(otherUid) && starting && actor) {
        notifyQuietly(otherUid, { type: "follow", actor });
      }
    },
    reload: following.retry,
  };
}
