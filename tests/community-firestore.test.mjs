import { mockModule } from "./helpers/mock-modules.mjs";
import assert from "node:assert/strict";
import fs from "node:fs";
import test, { beforeEach } from "node:test";

mockModule("@/core/firebase/firestore", "export const getDb = () => ({});");
mockModule(
  "firebase/firestore",
  `
const unused = () => { throw new Error("Unexpected Firebase call"); };
export const arrayRemove = unused, arrayUnion = unused, documentId = unused,
  getCountFromServer = unused, limit = unused, orderBy = unused,
  query = unused, startAfter = unused, updateDoc = unused, where = unused,
  setDoc = unused, deleteDoc = unused;
export const collectionGroup = unused, getDocsFromServer = unused;
export class Timestamp {}
export const serverTimestamp = () => "server-time";
export const increment = (value) => ({ increment: value });
export const collection = (parent, ...parts) => ({ path: [parent.path, ...parts].filter(Boolean).join("/") });
export const doc = (parent, ...parts) => ({
  id: parts.at(-1) ?? "new-comment",
  path: [parent.path, ...parts.length ? parts : ["new-comment"]].filter(Boolean).join("/"),
});
export const writeBatch = () => globalThis.communityDb.batch();
export const getDoc = (ref) => globalThis.communityDb.get(ref);
export const getDocs = unused;
export const runTransaction = (_db, task) => task(globalThis.communityDb.transaction);
`,
);
const { addComment, deleteComment, report } =
  await import("../src/features/community/model/FirestoreCommunityRepository.ts");
let writes;
let exists;
let denied;
beforeEach(() => {
  writes = [];
  exists = false;
  denied = false;
  const get = async (ref) => {
    if (denied)
      throw Object.assign(new Error("denied"), { code: "permission-denied" });
    return {
      id: ref.id,
      exists: () => exists,
      data: () => ({ text: "Comment", createdAt: null }),
    };
  };
  globalThis.communityDb = {
    get,
    batch: () => ({
      set: (ref, data) => writes.push({ type: "set", ref, data }),
      update: (ref, data) => writes.push({ type: "update", ref, data }),
      delete: (ref) => writes.push({ type: "delete", ref }),
      commit: async () => writes.push({ type: "commit" }),
    }),
    transaction: {
      get,
      set: (ref, data) => writes.push({ type: "set", ref, data }),
      update: (ref, data) => writes.push({ type: "update", ref, data }),
      delete: (ref) => writes.push({ type: "delete", ref }),
    },
  };
});

test("creating and deleting comments pin each counter write to its comment id", async () => {
  await addComment("post", { uid: "me" }, " Comment ");
  assert.equal(writes[0].ref.path, "posts/post/comments/new-comment");
  assert.equal(writes[0].data.text, "Comment");
  assert.deepEqual(writes[1].data, {
    commentCount: { increment: 1 },
    lastCommentId: "new-comment",
  });
  assert.equal(writes.length, 2);
  writes.length = 0;
  exists = true;
  await deleteComment("post", "old-comment");
  assert.equal(writes[0].ref.path, "posts/post/comments/old-comment");
  assert.deepEqual(writes[1].data, {
    commentCount: { increment: -1 },
    lastDeletedCommentId: "old-comment",
  });
  assert.equal(writes.length, 2);
});

test("reports use a transaction to distinguish new, duplicate, and denied submissions", async () => {
  await report("post", "me", "spam", " note ");
  assert.equal(writes.length, 1);
  assert.equal(writes[0].ref.path, "reports/post_me");
  assert.equal(writes[0].data.note, "note");
  exists = true;
  await report("post", "me", "spam", "changed");
  assert.equal(writes.length, 1);
  denied = true;
  await assert.rejects(report("post", "me", "spam", "note"), {
    code: "permission-denied",
  });
});

// Evaluate the counter expressions from the actual rules without a Firebase install.
// This does not replace compiling and exercising the rules in the emulator.
const rules = fs.readFileSync(
  new URL("../firestore.rules", import.meta.url),
  "utf8",
);
function expression(source, extra = {}) {
  const js = source
    .replace(/([\w.]+) is int/g, "Number.isInteger($1)")
    .replace(/([\w.]+) is string/g, '(typeof $1 === "string")')
    .replace(
      /\/databases\/\$\(database\)\/documents\/posts\/\$\(postId\)(?:\/comments\/\$\(([^)]+)\))?/g,
      (_path, id) =>
        id ? "`posts/${postId}/comments/${" + id + "}`" : "`posts/${postId}`",
    );
  return new Function(...Object.keys(extra), js)(...Object.values(extra));
}
const counterBody = rules.match(
  /function validCommentCountStep\(postId\) \{([\s\S]*?)\n    \}/,
)[1];
function counterAllowed(before, after, oldComments = [], newComments = []) {
  const data = { ...after };
  Object.defineProperty(data, "diff", {
    value: (old) => ({
      affectedKeys: () => ({
        hasOnly: (allowed) =>
          [...new Set([...Object.keys(old), ...Object.keys(after)])]
            .filter((key) => old[key] !== after[key])
            .every((key) => allowed.includes(key)),
      }),
    }),
  });
  return expression(counterBody, {
    resource: { data: before },
    request: { resource: { data } },
    postId: "post",
    exists: (path) => oldComments.includes(path.split("/").at(-1)),
    existsAfter: (path) => newComments.includes(path.split("/").at(-1)),
  });
}

test("counter rules reject standalone increments, decrements, and reused comments", () => {
  assert.equal(
    counterAllowed(
      { commentCount: 2 },
      { commentCount: 3, lastCommentId: "a" },
    ),
    false,
  );
  assert.equal(
    counterAllowed(
      { commentCount: 2 },
      { commentCount: 1, lastDeletedCommentId: "a" },
    ),
    false,
  );
  assert.equal(
    counterAllowed(
      { commentCount: 2 },
      { commentCount: 3, lastCommentId: "a" },
      ["a"],
      ["a"],
    ),
    false,
  );
  assert.equal(
    counterAllowed(
      { commentCount: 2 },
      { commentCount: 3, lastCommentId: "a" },
      [],
      ["a"],
    ),
    true,
  );
  assert.equal(
    counterAllowed(
      { commentCount: 2 },
      { commentCount: 1, lastDeletedCommentId: "a" },
      ["a"],
      [],
    ),
    true,
  );
});

test("child rules reject multiple comments paired with a single increment or decrement", () => {
  for (const [field, delta] of [
    ["lastCommentId", 1],
    ["lastDeletedCommentId", -1],
  ]) {
    const pattern = new RegExp(
      `getAfter\\([^\\n]+\\)\\.data\\.${field} == commentId[\\s\\S]*?commentCount ([+-]) 1`,
    );
    const source = rules.match(pattern)[0];
    const after = { commentCount: 2 + delta, [field]: "a" };
    for (const commentId of ["a", "b"]) {
      const allowed = expression(`return ${source};`, {
        commentId,
        postId: "post",
        get: () => ({ data: { commentCount: 2 } }),
        getAfter: () => ({ data: after }),
      });
      assert.equal(allowed, commentId === "a");
    }
  }
});

test("report reads permit the reporter, including a missing transaction target, and deny other reporters", () => {
  const source = rules
    .match(/match \/reports\/\{reportId\} \{\s*allow get: if ([\s\S]*?);/)[1]
    .replaceAll(".size()", ".length")
    .replace(/reportId\[([^:]+):([^\]]+)\]/g, "reportId.slice($1, $2)");
  for (const [reportId, resource, allowed] of [
    ["post_me", { data: { reporterUid: "me" } }, true],
    ["post_me", null, true],
    ["post_other", { data: { reporterUid: "other" } }, false],
    ["post_other", null, false],
    ["post_not_me", { data: { reporterUid: "not_me" } }, false],
  ]) {
    assert.equal(
      expression(`return ${source};`, {
        reportId,
        resource,
        request: { auth: { uid: "me" } },
        signedIn: () => true,
      }),
      allowed,
    );
  }
});
