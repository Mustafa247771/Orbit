import { mockModule } from "./helpers/mock-modules.mjs";
import assert from "node:assert/strict";
import test from "node:test";

const constraints = [];
mockModule("@/core/firebase/firestore", "export const getDb = () => ({});");
mockModule(
  "firebase/firestore",
  `
const unused = () => { throw new Error("Unexpected Firebase call"); };
export const arrayRemove = unused, arrayUnion = unused, deleteDoc = unused, doc = unused,
  documentId = unused, getCountFromServer = unused, getDoc = unused, increment = unused,
  runTransaction = unused, serverTimestamp = unused, setDoc = unused, startAfter = unused,
  updateDoc = unused, writeBatch = unused;
export class Timestamp {}
export const collection = (_db, name) => ({ name });
export const orderBy = (field) => ({ type: "orderBy", field });
export const where = (field, op, value) => ({ type: "where", field, op, value });
export const limit = (count) => ({ type: "limit", count });
export const query = (_source, ...parts) => ({ parts });
export const collectionGroup = unused, getDocs = unused;
export const getDocsFromServer = async (request) => {
  globalThis.communitySearch.push(...request.parts);
  return { docs: [] };
};
`,
);
globalThis.communitySearch = constraints;
const { searchObservers } =
  await import("../src/features/community/model/FirestoreCommunityRepository.ts");

test("observer search covers every name that starts with the typed prefix", async () => {
  await searchObservers("  Ali ");
  const range = constraints.filter((item) => item.type === "where");
  assert.deepEqual(range, [
    { type: "where", field: "nameLower", op: ">=", value: "ali" },
    { type: "where", field: "nameLower", op: "<=", value: "ali\uf8ff" },
  ]);
});

test("a blank search asks Firestore for nothing", async () => {
  constraints.length = 0;
  assert.deepEqual(await searchObservers("   "), []);
  assert.equal(constraints.length, 0);
});
