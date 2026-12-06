import { useAccountSet } from "@/viewmodels/useAccountSet";
import { useAuthSession } from "@/features/auth/viewmodels/AuthProvider";
import type { ApodEntry } from "../model/Apod";
import {
  MAX_FAVORITES,
  parseFavorites,
  toFavorite,
  type ApodFavorite,
} from "../model/apodFavorites";

const OPTIONS = {
  parse: parseFavorites,
  idOf: (item: ApodFavorite) => item.date,
  maxItems: MAX_FAVORITES,
  offlineNotice:
    "Saved on this phone — will sync to your account when you're online.",
  messages: {
    loadFailed: "Your saved discoveries could not be loaded.",
    saveFailed: "Couldn't save your change. Please try again.",
    notReady: "Your saved discoveries are still loading. Try again in a moment.",
  },
};

export function useApodFavorites() {
  const uid = useAuthSession().user?.uid ?? null;
  const saved = useAccountSet(uid, "apodFavorites", OPTIONS);

  return {
    items: saved.items,
    savedCount: saved.items.length,
    loading: !saved.loaded,
    error: saved.error,
    notice: saved.notice,
    isSaved: saved.has,
    toggle: (entry: ApodEntry) => saved.toggle(toFavorite(entry, Date.now())),
    remove: saved.remove,
    retry: saved.retry,
  };
}
