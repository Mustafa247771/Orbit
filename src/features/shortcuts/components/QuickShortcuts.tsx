import { useReduceMotion } from "@/viewmodels/useReduceMotion";

import { useQuickShortcuts } from "../viewmodels/useQuickShortcuts";
import { QuickActions, type QuickActionsLevel } from "./QuickActions";
import { QuickSettingsSheet } from "./QuickSettingsSheet";

type QuickShortcutsProps = {
  hidden?: boolean;
  showSettings?: boolean;
  showCamera?: boolean;
  level: QuickActionsLevel;
};

/** The two corner buttons and the settings sheet they open. */
export function QuickShortcuts({
  hidden = false,
  showSettings = true,
  showCamera = true,
  level,
}: QuickShortcutsProps) {
  const reduceMotion = useReduceMotion();
  const shortcuts = useQuickShortcuts();

  return (
    <>
      <QuickActions
        hidden={hidden}
        reduceMotion={reduceMotion}
        signedIn={shortcuts.signedIn}
        showSettings={showSettings}
        showCamera={showCamera}
        level={level}
        onCamera={shortcuts.openCamera}
        onSettings={shortcuts.openSettings}
      />
      <QuickSettingsSheet
        visible={shortcuts.settingsOpen}
        showProfile={shortcuts.showProfile}
        onClose={shortcuts.closeSettings}
        onOpenProfile={shortcuts.openProfile}
      />
    </>
  );
}
