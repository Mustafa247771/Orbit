import { useAccountSet } from "@/core/storage/accountSet";
import { parseFollowing } from "../model/following";

const OPTIONS = {
  parse: parseFollowing,
  idOf: (id: string) => id,
  messages: {
    loadFailed:
      "Your following list could not be loaded. Check your connection and try again.",
    saveFailed: "Your following change could not be saved. Please try again.",
  },
};

export function useFollowing(uid: string | null) {
  const following = useAccountSet(uid, "following", OPTIONS);

  return {
    ids: following.items,
    ready: following.loaded,
    error: following.error,
    toggle: (otherUid: string) => {
      if (otherUid !== uid) following.toggle(otherUid);
    },
    reload: following.retry,
  };
}
