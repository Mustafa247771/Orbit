import assert from "node:assert/strict";
import test from "node:test";
import { mockModule } from "./helpers/mock-modules.mjs";

// The first setDoc waits until the test releases it, so later writes queue behind it.
const fake = { releases: [], files: new Map() };
globalThis.cloudDocQueueTest = fake;

mockModule("@/core/firebase/firestore", "export const getDb = () => ({});");
mockModule(
  "@/core/firebase/client",
  `export const getFirebaseAuth = () => ({ currentUser: { uid: "u1" } });`,
);
mockModule(
  "./jsonFile",
  `const files = globalThis.cloudDocQueueTest.files;
export const readJson = async (name) => files.get(name) ?? null;
export const writeJson = async (name, value) => { files.set(name, value); };
export const removeJson = async (name) => { files.delete(name); };`,
);
mockModule(
  "firebase/firestore",
  `const fake = globalThis.cloudDocQueueTest;
export const collection = () => ({});
export const doc = () => ({});
export const serverTimestamp = () => "server-time";
export const getDoc = async () => ({ exists: () => false });
export const getDocs = async () => ({ docs: [] });
export const deleteDoc = async () => {};
export const setDoc = () => new Promise((resolve) => fake.releases.push(resolve));`,
);

const { writeAccountDoc, deleteAccountDocs } = await import("../src/core/storage/cloudDoc.ts");

const settle = (promise) =>
  Promise.race([
    promise,
    new Promise((_, reject) => setTimeout(() => reject(new Error("write never settled")), 2000)),
  ]);

const tick = () => new Promise((resolve) => setTimeout(resolve, 0));

test("a write queued behind a running write settles after deleteAccountDocs", async () => {
  const running = writeAccountDoc("u1", "notes", ["a"]);
  await tick();
  assert.equal(fake.releases.length, 1);
  const queued = writeAccountDoc("u1", "notes", ["b"]);

  // Drops the queued write, then lets the running upload finish.
  const deleted = deleteAccountDocs("u1");
  await tick();
  fake.releases.shift()();

  assert.deepEqual(await settle(running), { synced: true, error: null });
  assert.deepEqual(await settle(queued), { synced: false, error: null });
  assert.deepEqual(await settle(deleted), { error: null });
});

test("quick writes still report the newest write's result", async () => {
  const first = writeAccountDoc("u1", "list", [1]);
  await tick();
  const skipped = writeAccountDoc("u1", "list", [2]);
  const newest = writeAccountDoc("u1", "list", [3]);
  await tick();
  fake.releases.shift()();
  await tick();
  fake.releases.shift()();

  assert.deepEqual(await settle(first), { synced: true, error: null });
  assert.deepEqual(await settle(newest), { synced: true, error: null });
  assert.deepEqual(await settle(skipped), { synced: true, error: null });
  assert.equal(fake.releases.length, 0);
});
