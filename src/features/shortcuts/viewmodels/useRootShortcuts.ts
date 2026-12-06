import { usePathname } from "expo-router";
import { useEffect, useState } from "react";
import { Keyboard, Platform } from "react-native";

import { shortcutsFor } from "../model/shortcutRoutes";

const SHOW = Platform.OS === "ios" ? "keyboardWillShow" : "keyboardDidShow";
const HIDE = Platform.OS === "ios" ? "keyboardWillHide" : "keyboardDidHide";

/** Which shortcuts the current screen shows, and whether the keyboard is in the way. */
export function useRootShortcuts() {
  const pathname = usePathname();
  const [keyboardShown, setKeyboardShown] = useState(false);

  useEffect(() => {
    const shown = Keyboard.addListener(SHOW, () => setKeyboardShown(true));
    const hidden = Keyboard.addListener(HIDE, () => setKeyboardShown(false));
    return () => {
      shown.remove();
      hidden.remove();
    };
  }, []);

  return { ...shortcutsFor(pathname), keyboardShown };
}
