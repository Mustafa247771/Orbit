import type { CatalogueMode } from "@/core/satellites/catalogueFilters";
import {
  readTracking,
  writeTracking,
  type TrackingPreferences,
} from "@/core/satellites/TrackingRepository";
import { useAuthSession } from "@/features/auth/viewmodels/AuthProvider";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

const SYNC_NOTICE =
  "Saved on this phone - will sync to your account when you're online.";

type TrackingState = {
  uid: string | null;
  preferences: TrackingPreferences | null;
  notice: string | null;
  error: string | null;
  saving: boolean;
};

export function useTracking() {
  const uid = useAuthSession().user?.uid ?? null;
  const [state, setState] = useState<TrackingState>({
    uid,
    preferences: null,
    notice: null,
    error: null,
    saving: false,
  });
  const [attempt, setAttempt] = useState(0);
  // State of another account is never shown for this one.
  const mine = state.uid === uid ? state : null;
  const preferences = mine?.preferences ?? null;
  const saving = mine?.saving ?? false;

  useEffect(() => {
    let active = true;
    readTracking(uid).then(
      (stored) => {
        if (!active) return;
        setState({
          uid,
          saving: false,
          preferences: stored.initialized ? stored.preferences : null,
          notice: stored.unsynced && stored.initialized ? SYNC_NOTICE : null,
          error: stored.initialized
            ? null
            : "Connect to load your account's tracking settings, then try again.",
        });
      },
      () => {
        if (!active) return;
        setState({
          uid,
          saving: false,
          preferences: null,
          notice: null,
          error: "Your saved tracking settings could not be read. Try again.",
        });
      },
    );
    return () => {
      active = false;
    };
  }, [uid, attempt]);

  const retry = useCallback(() => setAttempt((count) => count + 1), []);
  const trackedIds = useMemo(
    () => new Set(preferences?.trackedIds),
    [preferences],
  );

  // One write at a time. The controls disable only after the next render, so a
  // second tap in between must be refused here, or it would write over the first.
  const writing = useRef(false);
  const save = async (next: TrackingPreferences) => {
    if (!preferences || saving || writing.current) return false;
    writing.current = true;
    setState((current) => ({ ...current, saving: true }));
    try {
      const written = await writeTracking(uid, next);
      setState((current) =>
        current.uid === uid
          ? {
              ...current,
              preferences: next,
              saving: false,
              notice: written.unsynced ? SYNC_NOTICE : null,
              error: null,
            }
          : current,
      );
      return true;
    } catch {
      setState((current) =>
        current.uid === uid
          ? {
              ...current,
              saving: false,
              error:
                "Your tracking settings could not be saved. Please try again.",
            }
          : current,
      );
      return false;
    } finally {
      writing.current = false;
    }
  };

  const changeMode = (mode: CatalogueMode) =>
    preferences ? save({ ...preferences, mode }) : Promise.resolve(false);
  const toggleTracked = (id: number) => {
    if (!preferences) return Promise.resolve(false);
    const ids = new Set(preferences.trackedIds);
    if (ids.has(id)) ids.delete(id);
    else ids.add(id);
    return save({ ...preferences, trackedIds: [...ids] });
  };

  return {
    preferences,
    trackedIds,
    loaded: preferences !== null,
    saving,
    retry,
    changeMode,
    toggleTracked,
    error: mine?.error ?? null,
    notice: mine?.notice ?? null,
  };
}
