import { selectionHaptic } from "@/core/preferences";
import { useAuthSession } from "@/features/auth/viewmodels/AuthProvider";
import { router, usePathname } from "expo-router";
import { useCallback, useState } from "react";

const NEW_SIGHTING = "/sightings/new";

/** The camera and settings shortcuts, available to guests and signed-in users. */
export function useQuickShortcuts() {
  const { canAccessAccount: signedIn } = useAuthSession();
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [wasSignedIn, setWasSignedIn] = useState(signedIn);
  const pathname = usePathname();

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
    // Already on the form: ask it for a photo instead of stacking a second copy.
    if (pathname === NEW_SIGHTING) router.setParams({ capture: String(Date.now()) });
    else router.push(NEW_SIGHTING);
  }, [signedIn, pathname]);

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
