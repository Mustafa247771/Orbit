import assert from "node:assert/strict";
import test from "node:test";
import { mockModule } from "./helpers/mock-modules.mjs";

// The current container; old records point at a different one.
const DOC = "file:///var/mobile/Containers/Data/Application/NEW/Documents";
const OLD = "file:///var/mobile/Containers/Data/Application/OLD/Documents";
const state = { raw: [], deleted: [], copies: [] };
globalThis.sightingPhotoPath = state;
mockModule(
  "@/core/storage/jsonFile",
  `const state = globalThis.sightingPhotoPath;
export const readJson = async () => structuredClone(state.raw);
export const writeJson = async (_name, value) => { state.raw = structuredClone(value); };
export const removeJson = async () => {};`,
);
mockModule(
  "expo-file-system",
  `export const Paths = { document: { uri: "${DOC}" } };
export class Directory { constructor(...parts) { this.uri = parts.map((p) => p.uri ?? p).join("/"); } create() {} }
export class File {
  constructor(...parts) { this.uri = parts.map((p) => p.uri ?? p).join("/"); }
  get exists() { return true; }
  delete() { globalThis.sightingPhotoPath.deleted.push(this.uri); }
  async copy(to) { globalThis.sightingPhotoPath.copies.push(to.uri); }
}`,
);
const { saveSighting, listSightings, deleteSighting } = await import(
  "../src/features/sightings/model/LocalSightingRepository.ts"
);

const record = (id, photoUri) => ({
  id,
  ownerUid: "a",
  objectId: "25544",
  objectName: "ISS",
  caption: "A bright pass",
  observedAt: "2026-03-04T20:00:00.000Z",
  photoUri,
  location: null,
  visibility: "private",
});

test("a new save stores a relative path and returns a usable URI", async () => {
  state.raw = [];
  const saved = await saveSighting({
    ...record("x", ""),
    sourcePhotoUri: "file:///cache/picked.jpeg",
  });
  const stored = state.raw[0].photoUri;
  assert.match(stored, /^sightings\/[^/]+\.jpg$/);
  assert.equal(saved.photoUri, `${DOC}/${stored}`);
  assert.deepEqual(state.copies, [saved.photoUri]);
});

test("an old absolute path from another container resolves to the current one", async () => {
  state.raw = [
    record("old", `${OLD}/sightings/old.jpg`),
    record("new", "sightings/new.png"),
    record("ext", "file:///elsewhere/keep.jpg"),
  ];
  const listed = await listSightings("a");
  assert.deepEqual(
    listed.map((s) => s.photoUri),
    [`${DOC}/sightings/old.jpg`, `${DOC}/sightings/new.png`, "file:///elsewhere/keep.jpg"],
  );
});

test("delete removes the photo in the current container, also for old records", async () => {
  state.raw = [
    record("old", `${OLD}/sightings/old.jpg`),
    record("new", "sightings/new.jpg"),
    record("ext", "file:///elsewhere/keep.jpg"),
  ];
  state.deleted = [];
  await deleteSighting("a", "old");
  await deleteSighting("a", "new");
  await deleteSighting("a", "ext");
  assert.deepEqual(state.deleted, [`${DOC}/sightings/old.jpg`, `${DOC}/sightings/new.jpg`]);
  assert.deepEqual(state.raw, []);
});

test("the next write migrates old absolute records to relative paths", async () => {
  state.raw = [record("old", `${OLD}/sightings/old.jpg`), record("gone", "sightings/gone.jpg")];
  await deleteSighting("a", "gone");
  assert.deepEqual(state.raw.map((s) => s.photoUri), ["sightings/old.jpg"]);
});
