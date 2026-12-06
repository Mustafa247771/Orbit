import { readCached } from "@/core/satellites/CatalogueRepository";
import { readTracking } from "@/core/satellites/TrackingRepository";

import { SIGHTING_OBJECTS } from "./Sighting";

export type NamedSatellite = { id: string; name: string };

/**
 * The tracked satellites that have a name in the saved catalogue. Reads only
 * what is on the phone: CelesTrak blocks repeat downloads.
 */
export async function trackedSatellites(uid: string): Promise<NamedSatellite[]> {
  const [{ preferences }, { catalogue }] = await Promise.all([
    readTracking(uid),
    readCached(),
  ]);
  const wanted = new Set(preferences.trackedIds);
  return (catalogue?.objects ?? [])
    .filter(
      (object) => wanted.has(object.id) && String(object.id) !== SIGHTING_OBJECTS[0].value,
    )
    .map((object) => ({ id: String(object.id), name: object.elements.OBJECT_NAME }));
}
