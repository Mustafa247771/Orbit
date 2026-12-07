import assert from "node:assert/strict";
import test, { mock } from "node:test";
import { mockModule } from "./helpers/mock-modules.mjs";

// The count request never answers, like a stalled or captive network.
mockModule("@/core/firebase/firestore", "export const getDb = () => ({});");
mockModule(
  "firebase/firestore",
  `const unused = () => { throw new Error("Unexpected Firebase call"); };
export const arrayRemove = unused, arrayUnion = unused, collectionGroup = unused,
  doc = unused, documentId = unused, getDoc = unused, getDocs = unused,
  getDocsFromServer = unused, increment = unused, limit = unused, orderBy = unused,
  runTransaction = unused, serverTimestamp = unused, startAfter = unused;
export class Timestamp {}
export const collection = () => ({});
export const where = () => ({});
export const query = () => ({});
export const getCountFromServer = () => new Promise(() => {});`,
);

const { countPostsByAuthor } = await import(
  "../src/features/community/model/FirestoreCommunityRepository.ts"
);

test("a stalled post count fails with a timeout instead of waiting for good", async () => {
  mock.timers.enable({ apis: ["setTimeout"] });
  try {
    const count = countPostsByAuthor("u1");
    mock.timers.tick(8000);
    await assert.rejects(count, { code: "timeout" });
  } finally {
    mock.timers.reset();
  }
});
