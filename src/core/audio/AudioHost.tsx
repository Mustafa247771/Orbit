import { setAudioModeAsync } from "expo-audio";
import { useEffect, useState, useSyncExternalStore } from "react";
import { AppState } from "react-native";

import { useDevicePreferences, usePreferencesLoaded } from "@/core/preferences";
import { initAudio, setMusicPlaying, warnAudio } from "./player";

// Off on purpose: the Android ringer (vibrate/silent) and the iOS silent switch mute every sound
const AUDIO_MODE = {
  playsInSilentMode: false,
  interruptionMode: "mixWithOthers",
  shouldPlayInBackground: false,
} as const;

function subscribeToAppState(onChange: () => void): () => void {
  const subscription = AppState.addEventListener("change", onChange);
  return () => subscription.remove();
}

function isForeground(): boolean {
  return AppState.currentState === "active";
}

/** Mounted once at the root: sets the audio mode and keeps the ambient music in step with the setting. */
export function AudioHost(): null {
  const { music } = useDevicePreferences();
  const loaded = usePreferencesLoaded();
  const [modeReady, setModeReady] = useState(false);
  const foreground = useSyncExternalStore(
    subscribeToAppState,
    isForeground,
    isForeground,
  );

  useEffect(() => initAudio(), []);

  useEffect(() => {
    setAudioModeAsync(AUDIO_MODE)
      .catch((error: unknown) =>
        warnAudio("setAudioModeAsync failed, platform defaults apply", error),
      )
      .then(() => setModeReady(true));
  }, []);

  useEffect(() => {
    if (loaded && modeReady) setMusicPlaying(music && foreground);
  }, [loaded, modeReady, music, foreground]);

  return null;
}
