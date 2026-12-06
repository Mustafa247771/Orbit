import { selectionHaptic } from "@/core/preferences";
import { useAuthSession } from "@/features/auth/viewmodels/AuthProvider";
import { router } from "expo-router";
import { useCallback, useState } from "react";

/** The camera and settings shortcuts, available to guests and signed-in users. */
export function useQuickShortcuts() {
  const { canAccessAccount: signedIn } = useAuthSession();
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [wasSignedIn, setWasSignedIn] = useState(signedIn);

  // Signing in or out closes the sheet, so it cannot come back with the wrong buttons.
  if (wasSignedIn !== signedIn) {
    setWasSignedIn(signedIn);
    setSettingsOpen(false);
  }

  const openCamera = useCallback(() => {
    if (!signedIn) {
      router.push("/login");
      return;
    }
    selectionHaptic();
    router.push("/sightings/new");
  }, [signedIn]);

  const openSettings = useCallback(() => {
    selectionHaptic();
    setSettingsOpen(true);
  }, []);

  const closeSettings = useCallback(() => setSettingsOpen(false), []);

  const openProfile = useCallback(() => {
    setSettingsOpen(false);
    router.push("/profile");
  }, []);

  return {
    signedIn,
    // Profile needs an account.
    showProfile: signedIn,
    settingsOpen,
    openCamera,
    openSettings,
    closeSettings,
    openProfile,
  };
}
