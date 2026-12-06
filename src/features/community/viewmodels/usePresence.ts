import { useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";

import { communityErrorMessage } from "../model/communityErrors";
import type { AuthorSnapshot, Observer } from "../model/communityTypes";
import { recentObservers, touchPresence } from "../model/FirestoreCommunityRepository";

const REFRESH_MS = 5 * 60_000;

export function usePresence(author: AuthorSnapshot | null) {
  const [observers, setObservers] = useState<Observer[]>([]);
  const [activeToday, setActiveToday] = useState(0);
  const [now, setNow] = useState(() => Date.now());
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useFocusEffect(
    useCallback(() => {
      let cancelled = false;
      setNow(Date.now());
      setError(null);
      setLoading(true);
      const timer = setInterval(() => setNow(Date.now()), 30_000);
      const refresh = async () => {
        try {
          if (author)
            await touchPresence({ ...author, lastActiveAt: Date.now() });
          const activity = author ? await recentObservers(4) : null;
          if (cancelled) return;
          setObservers(activity?.observers ?? []);
          setActiveToday(activity?.activeToday ?? 0);
          setError(null);
        } catch (failure) {
          if (!cancelled) setError(communityErrorMessage(failure));
        } finally {
          if (!cancelled) setLoading(false);
        }
      };
      void refresh();
      // Staying on the screen must not turn the observer "offline".
      const heartbeat = setInterval(() => void refresh(), REFRESH_MS);
      return () => {
        cancelled = true;
        clearInterval(timer);
        clearInterval(heartbeat);
      };
    }, [author]),
  );

  return {
    observers,
    activeToday,
    now,
    error,
    subtitle:
      loading && !observers.length && !activeToday
        ? "Finding observers under the shared sky…"
        : error
          ? "Observer activity is unavailable right now"
          : `${activeToday} observers active today`,
    moreObservers: Math.max(0, activeToday - observers.length),
  };
}
