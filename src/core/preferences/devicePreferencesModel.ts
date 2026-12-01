import { flag, isRecord } from "@/core/validation/guards";

export type DevicePreferences = {
  units: "metric" | "imperial";
  haptics: boolean;
  reduceMotion: boolean;
  music: boolean;
  soundEffects: boolean;
};

export type Units = DevicePreferences["units"];

export const DEFAULT_DEVICE_PREFERENCES: DevicePreferences = {
  units: "metric",
  haptics: true,
  reduceMotion: false,
  music: true,
  soundEffects: true,
};

const defaults = DEFAULT_DEVICE_PREFERENCES;

/** Reads the saved file; anything missing or invalid falls back to its default. */
export function parseDevicePreferences(raw: unknown): DevicePreferences {
  const source = isRecord(raw) ? raw : {};

  return {
    units:
      source.units === "metric" || source.units === "imperial"
        ? source.units
        : defaults.units,
    haptics: flag(source.haptics, defaults.haptics),
    reduceMotion: flag(source.reduceMotion, defaults.reduceMotion),
    music: flag(source.music, defaults.music),
    soundEffects: flag(source.soundEffects, defaults.soundEffects),
  };
}

/** The same object when the patch changes nothing, so listeners are not woken. */
export function mergePreferences(
  current: DevicePreferences,
  patch: Partial<DevicePreferences>,
): DevicePreferences {
  const changed = (Object.keys(patch) as (keyof DevicePreferences)[]).some(
    (key) => patch[key] !== undefined && patch[key] !== current[key],
  );
  return changed ? { ...current, ...patch } : current;
}
