import { router, useIsFocused } from "expo-router";
import { useState } from "react";

import { enterApp, useEnterAppWhenSignedIn } from "./useEnterApp";

export function useWelcomeViewModel() {
  const [still, setStill] = useState(false);
  const focused = useIsFocused();

  useEnterAppWhenSignedIn(focused);

  return {
    still,
    paused: still || !focused,
    toggleMotion: () => setStill((value) => !value),
    openAuth: (mode: "login" | "signup") => {
      router.push({ pathname: "./login", params: { mode } });
    },
    exploreGuest: enterApp,
  };
}
