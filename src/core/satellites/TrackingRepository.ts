import { readAccountDoc, writeAccountDoc } from "@/core/storage/cloudDoc";
import { readJson, writeJson } from "@/core/storage/jsonFile";
import { isRecord } from "@/core/validation/guards";
import type { CatalogueMode } from "./catalogueFilters";

// Guests have no account, so their choices stay in this phone file.
const FILE_NAME = "satellite-tracking.json";
const DOC_NAME = "tracking";

export type TrackingPreferences = {
  mode: CatalogueMode | null;
  trackedIds: number[];
};

// `unsynced` is true when the data only lives on this phone for now.
export type TrackingRead = {
  preferences: TrackingPreferences;
  unsynced: boolean;
  initialized: boolean;
};
export type TrackingWrite = { unsynced: boolean };

const DEFAULTS = (): TrackingPreferences => ({ mode: null, trackedIds: [] });

// Pure: defaults for nothing saved or unreadable data.
export function parseTrackingPreferences(raw: unknown): TrackingPreferences {
  if (
    !isRecord(raw) ||
    !Array.isArray(raw.trackedIds) ||
    (raw.mode !== null &&
      raw.mode !== "all" &&
      raw.mode !== "bright" &&
      raw.mode !== "tracked")
  )
    return DEFAULTS();

  const trackedIds = raw.trackedIds.filter(
    (id): id is number =>
      typeof id === "number" && Number.isSafeInteger(id) && id > 0,
  );

  return { mode: raw.mode, trackedIds: [...new Set(trackedIds)] };
}

export async function readTracking(uid: string | null): Promise<TrackingRead> {
  if (uid === null) {
    return {
      preferences: parseTrackingPreferences(await readJson(FILE_NAME)),
      unsynced: false,
      initialized: true,
    };
  }
  const result = await readAccountDoc(uid, DOC_NAME, parseTrackingPreferences);
  return {
    preferences: result.value,
    unsynced: result.source === "cache",
    initialized: result.initialized,
  };
}

export async function writeTracking(
  uid: string | null,
  value: TrackingPreferences,
): Promise<TrackingWrite> {
  if (uid === null) {
    await writeJson(FILE_NAME, value);
    return { unsynced: false };
  }
  const result = await writeAccountDoc(uid, DOC_NAME, value);
  return { unsynced: !result.synced };
}
