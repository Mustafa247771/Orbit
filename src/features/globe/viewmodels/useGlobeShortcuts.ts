import { selectionHaptic } from "@/core/preferences";
import { router } from "expo-router";
import { useCallback, useState } from "react";

type GlobeShortcutsOptions = {
  signedIn: boolean;
  menuOpen: boolean;
  hasSelection: boolean;
  openLogin: () => void;
};

/** The camera and settings shortcuts on the globe, available to guests and signed-in users. */
export function useGlobeShortcuts({
  signedIn,
  menuOpen,
  hasSelection,
  openLogin,
}: GlobeShortcutsOptions) {
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [wasSignedIn, setWasSignedIn] = useState(signedIn);

  // Signing in or out closes the sheet, so it cannot come back with the wrong buttons.
  if (wasSignedIn !== signedIn) {
    setWasSignedIn(signedIn);
    setSettingsOpen(false);
  }

  const openCamera = useCallback(() => {
    if (!signedIn) {
      openLogin();
      return;
    }
    selectionHaptic();
    router.push("/sightings/new");
  }, [signedIn, openLogin]);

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
    quickActionsHidden: menuOpen || hasSelection,
    settingsOpen,
    openCamera,
    openSettings,
    closeSettings,
    openProfile,
  };
}
