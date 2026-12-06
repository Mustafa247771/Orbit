import assert from "node:assert/strict";
import test from "node:test";
import { mockModule } from "./helpers/mock-modules.mjs";

const state = { raw: null, exists: false, writes: 0, copies: 0, fail: false };
globalThis.sightingStorageTest = state;
mockModule(
  "@/core/storage/jsonFile",
  `
const state = globalThis.sightingStorageTest;
const ledgers = new Map();
const journal = "sightings.json";
export const readJson = async (name) =>
  structuredClone(name === journal ? state.raw : ledgers.get(name) ?? null);
export const removeJson = async (name) => { ledgers.delete(name); };
export const writeJson = async (name, value) => {
  if (name !== journal) return void ledgers.set(name, structuredClone(value));
  await new Promise(resolve => setImmediate(resolve));
  if (state.fail) throw new Error("Disk full");
  state.writes++;
  state.raw = structuredClone(value);
  state.exists = true;
};`,
);
mockModule(
  "expo-file-system",
  `
export const Paths = { document: "document" };
export class Directory {
  constructor(...parts) { this.uri = parts.join("/"); }
  create() {}
}
export class File {
  constructor(...parts) { this.uri = parts.map(part => part.uri ?? part).join("/"); }
  get exists() { return globalThis.sightingStorageTest.exists; }
  async copy() { globalThis.sightingStorageTest.copies++; }
}`,
);
const { saveSighting, listSightings } =
  await import("../src/features/sightings/model/LocalSightingRepository.ts");
const { parseSightings } =
  await import("../src/features/sightings/model/sightingParsing.ts");
const { unpublishedSightings, markPublished } =
  await import("../src/features/community/model/publishLedger.ts");
const draft = (ownerUid, caption = "A bright pass") => ({
  ownerUid,
  caption,
  objectId: "25544",
  objectName: "ISS",
  visibility: "community",
  sourcePhotoUri: "file:///photo.jpeg",
  location: { cityLabel: "Cairo", latitude: 30, longitude: 31 },
  observedAt: "2024-05-01T18:00:00Z",
});

test("concurrent journal saves keep both owners and return only that owner's sightings", async () => {
  const [a, b] = await Promise.all([
    saveSighting(draft("a")),
    saveSighting(draft("b")),
  ]);
  assert.equal(state.raw.length, 2);
  assert.equal(state.copies, 2);
  assert.deepEqual(await listSightings("a"), [a]);
  assert.deepEqual(await listSightings("b"), [b]);
  assert.equal("sourcePhotoUri" in a, false);
  assert.equal("syncStatus" in a, false);
  assert.match(a.photoUri, /sightings\/.+\.jpg$/);
});

test("old-shape records parse, and publication rejects other owners and private records", async () => {
  const saved = state.raw[0];
  const legacy = { ...saved, id: "legacy", syncStatus: "pending-upload" };
  delete legacy.ownerUid;
  delete legacy.location;
  const parsed = parseSightings([legacy])[0];
  assert.equal(parsed.ownerUid, null);
  assert.equal(parsed.location, null);
  assert.equal("syncStatus" in parsed, false);
  const records = [
    { ...saved, id: "mine", ownerUid: "a" },
    { ...saved, id: "other", ownerUid: "b" },
    { ...legacy, ownerUid: null },
    { ...saved, id: "private", ownerUid: "a", visibility: "private" },
  ];
  assert.deepEqual(
    (await unpublishedSightings("a", records)).map((item) => item.id),
    ["mine"],
  );
  await markPublished("a", "mine", "post");
  assert.deepEqual(await unpublishedSightings("a", records), []);
});

test("the first signed-in user claims ownerless records once; other owners stay excluded", async () => {
  const base = {
    caption: "x",
    objectId: "25544",
    objectName: "ISS",
    visibility: "community",
    photoUri: "file:///p.jpg",
    location: null,
    observedAt: "2024-05-01T18:00:00Z",
  };
  const old = (id) => {
    const record = { ...base, id, syncStatus: "local" };
    delete record.ownerUid;
    return record;
  };
  state.raw = [old("o1"), { ...base, id: "b1", ownerUid: "b" }, old("o2")];
  state.exists = true;
  const writes = state.writes;
  assert.deepEqual((await listSightings("a")).map((s) => s.id), ["o1", "o2"]);
  assert.equal(state.writes, writes + 1);
  assert.deepEqual(state.raw.map((s) => s.ownerUid), ["a", "b", "a"]);
  assert.deepEqual((await listSightings("b")).map((s) => s.id), ["b1"]);
  assert.equal(state.writes, writes + 1);
});

test("unreadable or invalid journals refuse a save without overwriting the index", async () => {
  for (const raw of [null, {}, [{ broken: true }]]) {
    state.raw = raw;
    state.exists = true;
    const writes = state.writes;
    const copies = state.copies;
    await assert.rejects(saveSighting(draft("a")), /journal could not be read/);
    assert.equal(state.writes, writes);
    assert.equal(state.copies, copies);
    assert.deepEqual(state.raw, raw);
  }
});

test("a rejected write does not block the next journal save", async () => {
  state.raw = [];
  state.fail = true;
  await assert.rejects(saveSighting(draft("a", "failed")), /Disk full/);
  state.fail = false;
  const saved = await saveSighting(draft("a", "kept"));
  assert.deepEqual(await listSightings("a"), [saved]);
  await assert.rejects(saveSighting(draft("")), /Sign in/);
});
