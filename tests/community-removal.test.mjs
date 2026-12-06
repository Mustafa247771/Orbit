import { mockModule } from "./helpers/mock-modules.mjs";
import assert from "node:assert/strict";
import test, { beforeEach } from "node:test";

mockModule("@/core/firebase/firestore", "export const getDb = () => ({});");
mockModule(
  "firebase/firestore",
  `
const unused = () => { throw new Error("Unexpected Firebase call"); };
export const arrayRemove = unused, arrayUnion = unused, documentId = unused,
  getCountFromServer = unused, orderBy = unused, startAfter = unused;
export class Timestamp {}
export const serverTimestamp = () => "server-time";
export const increment = (value) => ({ increment: value });
export const limit = () => null;
export const where = () => null;
export const collection = (parent, ...parts) => ({ path: [parent.path, ...parts].filter(Boolean).join("/") });
export const collectionGroup = (_db, name) => ({ path: "group:" + name });
export const doc = (parent, ...parts) => ({ path: [parent.path, ...parts].filter(Boolean).join("/") });
export const query = (source) => source;
export const getDoc = unused;
export const getDocs = async () => ({ empty: true, size: 0, docs: [] });
export const getDocsFromServer = (request) => globalThis.removal.read(request.path);
export const runTransaction = (_db, task) => task(globalThis.removal.transaction);
`,
);
const { removeCommunityData } = await import(
  "../src/features/community/model/FirestoreCommunityRepository.ts"
);

let deleted;
beforeEach(() => {
  deleted = [];
  globalThis.removal = {
    read: async (path) =>
      path === "posts"
        ? { docs: [{ id: "mine" }] }
        : { docs: [{ id: "c1", ref: { parent: { parent: { id: "theirs" } } } }] },
    transaction: {
      get: async () => ({ exists: () => true }),
      delete: (ref) => deleted.push(ref.path),
      update: () => {},
    },
  };
});

test("account removal takes the posts, own comments and public entry", async () => {
  await removeCommunityData("me");
  assert.deepEqual(deleted, ["posts/mine", "posts/theirs/comments/c1", "users/me"]);
});

test("a console without the comment index or rule does not block account removal", async () => {
  for (const code of ["failed-precondition", "permission-denied"]) {
    deleted = [];
    globalThis.removal.read = async (path) => {
      if (path === "posts") return { docs: [] };
      throw Object.assign(new Error(code), { code });
    };
    await removeCommunityData("me");
    assert.deepEqual(deleted, ["users/me"]);
  }
});

test("a lost connection stops the removal", async () => {
  globalThis.removal.read = async () => {
    throw Object.assign(new Error("offline"), { code: "unavailable" });
  };
  await assert.rejects(removeCommunityData("me"), { code: "unavailable" });
  assert.deepEqual(deleted, []);
});
