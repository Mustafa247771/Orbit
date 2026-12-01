import { useSyncExternalStore } from "react";
import { useReducedMotion } from "react-native-reanimated";

import { enqueueByKey } from "@/core/async/keyedQueue";
import { readJson, writeJson } from "@/core/storage/jsonFile";
import {
  DEFAULT_DEVICE_PREFERENCES,
  mergePreferences,
  parseDevicePreferences,
  type DevicePreferences,
} from "./devicePreferencesModel";

// Kept under this name so settings saved by earlier builds survive.
const FILE_NAME = "device-settings.json";

type Store = { preferences: DevicePreferences; loaded: boolean };

let store: Store = { preferences: DEFAULT_DEVICE_PREFERENCES, loaded: false };
let pending: Partial<DevicePreferences> = {};
const listeners = new Set<() => void>();

function setStore(next: Store): void {
  if (next.preferences === store.preferences && next.loaded === store.loaded) return;
  store = next;
  listeners.forEach((listener) => listener());
}

function save(): Promise<void> {
  return enqueueByKey(FILE_NAME, () => writeJson(FILE_NAME, store.preferences));
}

/** Reads the saved file once; changes made before it finishes are kept on top of it. */
export async function loadDevicePreferences(): Promise<void> {
  if (store.loaded) return;
  const saved = parseDevicePreferences(await readJson(FILE_NAME));
  const merged = mergePreferences(saved, pending);
  const changedWhileLoading = merged !== saved;
  pending = {};
  setStore({ preferences: merged, loaded: true });
  if (changedWhileLoading) await save();
}

export function updateDevicePreferences(patch: Partial<DevicePreferences>): void {
  if (!store.loaded) pending = { ...pending, ...patch };
  const preferences = mergePreferences(store.preferences, patch);
  if (preferences === store.preferences) return;
  setStore({ ...store, preferences });
  if (store.loaded) void save().catch(() => undefined); // the setting still applies for this session
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function getDevicePreferences(): DevicePreferences {
  return store.preferences;
}

function getLoaded(): boolean {
  return store.loaded;
}

export function useDevicePreferences(): DevicePreferences {
  return useSyncExternalStore(subscribe, getDevicePreferences, getDevicePreferences);
}

/** False until the saved file has been read, so nothing acts on the defaults. */
export function usePreferencesLoaded(): boolean {
  return useSyncExternalStore(subscribe, getLoaded, getLoaded);
}

export function hapticsEnabled(): boolean {
  return store.preferences.haptics;
}

/** True when the system or the in-app setting asks for less motion. */
export function useReduceMotion(): boolean {
  const system = useReducedMotion();
  return useDevicePreferences().reduceMotion || system;
}
