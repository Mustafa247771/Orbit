import { updateDevicePreferences } from "@/core/preferences";
import type { DevicePreferences } from "@/core/preferences";

import { useDevicePreferences } from "./useDevicePreferences";

const UNIT_OPTIONS: readonly { value: DevicePreferences["units"]; label: string }[] = [
  { value: "metric", label: "Metric" },
  { value: "imperial", label: "Imperial" },
];

/** What the device settings card shows and changes. */
export function useDeviceSettingsViewModel() {
  const device = useDevicePreferences();

  return {
    ...device,
    unitOptions: UNIT_OPTIONS,
    setMusic: (music: boolean) => updateDevicePreferences({ music }),
    setSoundEffects: (soundEffects: boolean) => updateDevicePreferences({ soundEffects }),
    setUnits: (units: DevicePreferences["units"]) => updateDevicePreferences({ units }),
    setHaptics: (haptics: boolean) => updateDevicePreferences({ haptics }),
    setReduceMotion: (reduceMotion: boolean) => updateDevicePreferences({ reduceMotion }),
  };
}
