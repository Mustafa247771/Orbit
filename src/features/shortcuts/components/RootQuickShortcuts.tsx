import { useRootShortcuts } from "../viewmodels/useRootShortcuts";
import { QuickShortcuts } from "./QuickShortcuts";

/** The corner shortcuts on every screen except the ones that draw their own. */
export function RootQuickShortcuts() {
  const { settings, camera, keyboardShown } = useRootShortcuts();
  if (!settings && !camera) return null;

  return (
    <QuickShortcuts
      hidden={keyboardShown}
      showSettings={settings}
      showCamera={camera}
      level="plain"
    />
  );
}
