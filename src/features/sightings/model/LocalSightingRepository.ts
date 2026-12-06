import { Directory, File, Paths } from "expo-file-system";

import { enqueueByKey } from "@/core/async/keyedQueue";
import { readJson, writeJson } from "@/core/storage/jsonFile";
import type { NewSightingDraft, Sighting } from "./Sighting";
import { parseSightings } from "./sightingParsing";
import { persistPhoto } from "./persistPhoto";

const INDEX = "sightings.json";

async function readSightings(): Promise<Sighting[]> {
  const raw = await readJson(INDEX);
  if (raw === null && !new File(Paths.document, INDEX).exists) return [];
  const sightings = parseSightings(raw);
  if (!sightings)
    throw new Error(
      "Your sighting journal could not be read. Try again before saving a new sighting.",
    );
  return sightings;
}

export function listSightings(uid: string): Promise<Sighting[]> {
  return enqueueByKey(INDEX, async () => {
    let sightings = await readSightings();
    // Entries written before accounts existed have no owner; the first
    // signed-in user to open the journal on this device keeps them.
    if (sightings.some((sighting) => !sighting.ownerUid)) {
      sightings = sightings.map((sighting) =>
        sighting.ownerUid ? sighting : { ...sighting, ownerUid: uid },
      );
      await writeJson(INDEX, sightings);
    }
    return sightings.filter((sighting) => sighting.ownerUid === uid);
  });
}

// Only files this journal copied into its own folder are ever deleted.
function removePhoto(uri: string) {
  const folder = `${new Directory(Paths.document, "sightings").uri.replace(/\/$/, "")}/`;
  if (!uri.startsWith(folder)) return;
  try {
    const file = new File(uri);
    if (file.exists) file.delete();
  } catch {
    // The entry is already gone; a leftover file must not bring it back.
  }
}

function removeWhere(matches: (sighting: Sighting) => boolean): Promise<void> {
  return enqueueByKey(INDEX, async () => {
    const sightings = await readSightings();
    const removed = sightings.filter(matches);
    if (!removed.length) return;
    await writeJson(
      INDEX,
      sightings.filter((sighting) => !matches(sighting)),
    );
    removed.forEach((sighting) => removePhoto(sighting.photoUri));
  });
}

/** Deletes one entry and its photo. A community post made from it stays. */
export const deleteSighting = (uid: string, id: string) =>
  removeWhere((sighting) => sighting.ownerUid === uid && sighting.id === id);

/** Deletes everything this account logged on this phone. */
export const removeSightings = (uid: string) =>
  removeWhere((sighting) => sighting.ownerUid === uid);

export function saveSighting(draft: NewSightingDraft): Promise<Sighting> {
  return enqueueByKey(INDEX, async () => {
    if (!draft.ownerUid) throw new Error("Sign in before saving a sighting.");
    const sightings = await readSightings();
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
    const { sourcePhotoUri, ...details } = draft;
    const photoUri = await persistPhoto(sourcePhotoUri, id);
    const sighting = { ...details, id, photoUri };
    await writeJson(INDEX, [sighting, ...sightings]);
    return sighting;
  });
}
