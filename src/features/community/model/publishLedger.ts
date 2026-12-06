import { enqueueByKey } from "@/core/async/keyedQueue";
import { readJson, removeJson, writeJson } from "@/core/storage/jsonFile";
import type { Sighting } from "@/features/sightings/model/Sighting";

const fileName = (uid: string) => `community-published-${uid}.json`;
// Photos uploaded for posts that are not saved yet: sighting id to photo URL.
const uploadsName = (uid: string) => `community-uploads-${uid}.json`;

async function readLedger(
  uid: string,
  name: string = fileName(uid),
): Promise<Record<string, string>> {
  const value = await readJson(name);
  if (typeof value !== "object" || value === null || Array.isArray(value))
    return {};
  return Object.fromEntries(
    Object.entries(value).filter((entry) => typeof entry[1] === "string"),
  );
}

export async function unpublishedSightings(
  uid: string,
  sightings: Sighting[],
): Promise<Sighting[]> {
  return enqueueByKey(fileName(uid), async () => {
    const ledger = await readLedger(uid);
    return sightings.filter(
      (sighting) =>
        sighting.ownerUid === uid &&
        sighting.visibility === "community" &&
        !Object.prototype.hasOwnProperty.call(ledger, sighting.id),
    );
  });
}

export function markPublished(
  uid: string,
  sightingId: string,
  postId: string,
): Promise<void> {
  return enqueueByKey(fileName(uid), async () => {
    const ledger = await readLedger(uid);
    await writeJson(fileName(uid), { ...ledger, [sightingId]: postId });
    const uploads = await readLedger(uid, uploadsName(uid));
    if (sightingId in uploads) {
      delete uploads[sightingId];
      await writeJson(uploadsName(uid), uploads);
    }
  });
}

/** Ids of the sightings already shared as posts. */
export function publishedIds(uid: string): Promise<string[]> {
  return enqueueByKey(fileName(uid), async () => Object.keys(await readLedger(uid)));
}

export function uploadedPhoto(uid: string, sightingId: string): Promise<string | null> {
  return enqueueByKey(
    fileName(uid),
    async () => (await readLedger(uid, uploadsName(uid)))[sightingId] ?? null,
  );
}

export function rememberUpload(uid: string, sightingId: string, url: string): Promise<void> {
  return enqueueByKey(fileName(uid), async () => {
    const uploads = await readLedger(uid, uploadsName(uid));
    await writeJson(uploadsName(uid), { ...uploads, [sightingId]: url });
  });
}

export function clearLedger(uid: string): Promise<void> {
  return enqueueByKey(fileName(uid), async () => {
    await removeJson(fileName(uid));
    await removeJson(uploadsName(uid));
  });
}
