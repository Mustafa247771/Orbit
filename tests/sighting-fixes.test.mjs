import { mockModule } from "./helpers/mock-modules.mjs";
import assert from "node:assert/strict";
import test from "node:test";

const files = new Map();
const deleted = [];
const uploads = [];
const posts = { fail: true };
globalThis.sightingFixes = { files, deleted, uploads, posts };
mockModule(
  "@/core/storage/jsonFile",
  `const { files } = globalThis.sightingFixes;
export const readJson = async (name) => structuredClone(files.get(name) ?? null);
export const writeJson = async (name, value) => { files.set(name, structuredClone(value)); };
export const removeJson = async (name) => { files.delete(name); };`,
);
mockModule(
  "expo-file-system",
  `export const Paths = { document: "file:///doc" };
export class Directory { constructor(...parts) { this.uri = parts.join("/"); } create() {} }
export class File {
  constructor(...parts) { this.uri = parts.map((part) => part.uri ?? part).join("/"); }
  get exists() { return true; }
  delete() { globalThis.sightingFixes.deleted.push(this.uri); }
  async copy() {}
}`,
);
mockModule(
  "expo-location",
  `export const Accuracy = { Balanced: 3 };
export const requestForegroundPermissionsAsync = async () => ({ granted: true });
export const getCurrentPositionAsync = () => new Promise(() => {});
export const reverseGeocodeAsync = () => new Promise(() => {});`,
);
mockModule(
  "@/core/media/PhotoUploader",
  `export class PhotoUploadError extends Error {}
export const photoUploadAvailable = () => true;
export const uploadPhoto = async (uri) => { globalThis.sightingFixes.uploads.push(uri); return "https://photos/1.jpg"; };`,
);
mockModule(
  "./FirestoreCommunityRepository",
  `export const createPost = async (author, draft, id) => {
  if (globalThis.sightingFixes.posts.fail) throw Object.assign(new Error("offline"), { code: "unavailable" });
  return { ...draft, id };
};`,
);

const { getCurrentCoordinates, placeLabel } = await import("../src/core/location/location.ts");
const { photoDetails, parseLocalDateTime } = await import(
  "../src/features/sightings/model/photoDetails.ts"
);
const { deleteSighting, removeSightings, listSightings } = await import(
  "../src/features/sightings/model/LocalSightingRepository.ts"
);
const { publishSightings } = await import(
  "../src/features/community/model/publishSightings.ts"
);
const { clearLedger } = await import("../src/features/community/model/publishLedger.ts");

const entry = (id, ownerUid, over = {}) => ({
  id,
  ownerUid,
  objectId: "25544",
  objectName: "ISS",
  caption: "A bright pass",
  observedAt: "2026-03-04T20:00:00.000Z",
  photoUri: `file:///doc/sightings/${id}.jpg`,
  location: null,
  visibility: "community",
  ...over,
});

test("a phone that never gives a GPS fix or an address cannot hang the screen", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const fix = getCurrentCoordinates();
  const rejected = assert.rejects(fix, { name: "LocationError", kind: "unavailable" });
  await new Promise((resolve) => setImmediate(resolve));
  t.mock.timers.tick(15_000);
  await rejected;

  const label = placeLabel({ latitude: 30.04, longitude: 31.23 });
  await new Promise((resolve) => setImmediate(resolve));
  t.mock.timers.tick(5_000);
  assert.equal(await label, "30.04° N, 31.23° E");
});

test("a photo's own date and position are read from either platform's shape", () => {
  const now = new Date(2026, 11, 1).getTime();
  const taken = new Date(2026, 2, 4, 21, 15).getTime();
  assert.deepEqual(
    photoDetails(
      {
        DateTimeOriginal: "2026:03:04 21:15:09",
        GPSLatitude: -30,
        GPSLatitudeRef: "S",
        GPSLongitude: 31,
        GPSLongitudeRef: "E",
      },
      now,
    ),
    { takenAt: taken, coordinates: { latitude: -30, longitude: 31 } },
  );
  assert.deepEqual(
    photoDetails(
      {
        "{Exif}": { DateTimeOriginal: "2026:03:04 21:15:09" },
        "{GPS}": { Latitude: 30, LatitudeRef: "N", Longitude: 31, LongitudeRef: "W" },
      },
      now,
    ),
    { takenAt: taken, coordinates: { latitude: 30, longitude: -31 } },
  );
  const nothing = { takenAt: null, coordinates: null };
  assert.deepEqual(photoDetails(undefined, now), nothing);
  assert.deepEqual(
    photoDetails({ DateTime: "2999:01:01 00:00:00", GPSLatitude: 0, GPSLongitude: 0 }, now),
    nothing,
  );
  assert.equal(parseLocalDateTime("2026-02-31 10:00"), null);
  assert.equal(parseLocalDateTime("yesterday"), null);
});

test("deleting one sighting, or an account's, never touches other people's", async () => {
  files.set("sightings.json", [
    entry("a1", "a"),
    entry("a2", "a", { photoUri: "file:///elsewhere/keep.jpg" }),
    entry("a3", "a"),
    entry("b1", "b"),
  ]);
  await deleteSighting("a", "b1");
  await deleteSighting("a", "a1");
  assert.deepEqual((await listSightings("a")).map((item) => item.id), ["a2", "a3"]);
  await removeSightings("a");
  assert.deepEqual(files.get("sightings.json").map((item) => item.id), ["b1"]);
  assert.deepEqual(deleted, ["file:///doc/sightings/a1.jpg", "file:///doc/sightings/a3.jpg"]);
});

test("a retry after a failed post reuses the uploaded photo", async () => {
  files.set("sightings.json", [entry("s1", "me")]);
  const author = { uid: "me", name: "Me", initials: "M", rank: "R" };
  assert.equal((await publishSightings(author))[0].status, "failed");
  posts.fail = false;
  const [result] = await publishSightings(author);
  assert.equal(result.status, "published");
  assert.equal(result.post.photoUrl, "https://photos/1.jpg");
  assert.equal(uploads.length, 1);
  assert.deepEqual(files.get("community-uploads-me.json"), {});
  await clearLedger("me");
  assert.equal(files.has("community-published-me.json"), false);
  assert.equal(files.has("community-uploads-me.json"), false);
});
