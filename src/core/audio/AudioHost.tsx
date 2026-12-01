import { setAudioModeAsync } from "expo-audio";
import { useEffect, useState } from "react";
import { AppState } from "react-native";

import { usePreferencesLoaded, useDevicePreferences } from "@/core/preferences";
import { setMusicPlaying } from "./player";

/** Mounted once at the root: sets the audio mode and keeps the ambient music in step with the setting. */
export function AudioHost(): null {
  const { music } = useDevicePreferences();
  const loaded = usePreferencesLoaded();
  const [modeReady, setModeReady] = useState(false);
  const [foreground, setForeground] = useState(AppState.currentState === "active");

  useEffect(() => {
    setAudioModeAsync({
      playsInSilentMode: false,
      interruptionMode: "mixWithOthers",
      shouldPlayInBackground: false,
    })
      // The platform defaults still play sound.
      .catch(() => undefined)
      .then(() => setModeReady(true));
  }, []);

  useEffect(() => {
    const subscription = AppState.addEventListener("change", (state) =>
      setForeground(state === "active"),
    );
    return () => subscription.remove();
  }, []);

  useEffect(() => {
    if (loaded && modeReady) setMusicPlaying(music && foreground);
  }, [loaded, modeReady, music, foreground]);

  return null;
}
