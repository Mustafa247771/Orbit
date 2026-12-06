import { useSyncExternalStore } from "react";

import {
  getDevicePreferences,
  isDevicePreferencesLoaded,
  subscribeDevicePreferences,
  type DevicePreferences,
} from "@/core/preferences";

/** The device settings, re-rendering the caller when any of them changes. */
export function useDevicePreferences(): DevicePreferences {
  return useSyncExternalStore(
    subscribeDevicePreferences,
    getDevicePreferences,
    getDevicePreferences,
  );
}

/** False until the saved file has been read, so nothing acts on the defaults. */
export function usePreferencesLoaded(): boolean {
  return useSyncExternalStore(
    subscribeDevicePreferences,
    isDevicePreferencesLoaded,
    isDevicePreferencesLoaded,
  );
}
