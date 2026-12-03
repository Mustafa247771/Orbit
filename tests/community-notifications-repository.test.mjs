import { mockModule } from "./helpers/mock-modules.mjs";
import assert from "node:assert/strict";
import test, { beforeEach } from "node:test";

mockModule("@/core/firebase/firestore", "export const getDb = () => ({});");
mockModule(
  "firebase/firestore",
  `
export const serverTimestamp = () => "server-time";
export const collection = (_db, ...parts) => ({ path: parts.join("/") });
export const doc = (_db, ...parts) => ({ path: parts.join("/"), id: parts.at(-1) });
export const limit = (count) => ({ type: "limit", count });
export const orderBy = (field, direction) => ({ type: "orderBy", field, direction });
export const query = (source, ...parts) => ({ path: source.path, parts });
export const setDoc = (ref, data) => globalThis.inboxDb.set(ref, data);
export const getDocs = (request) => globalThis.inboxDb.list(request);
export const onSnapshot = (request, next, error) => globalThis.inboxDb.listen(request, next, error);
export const writeBatch = () => globalThis.inboxDb.batch();
`,
);
const {
  clearNotifications,
  deleteAllNotifications,
  listenNotifications,
  markNotificationsRead,
  sendNotification,
} = await import("../src/features/community/model/FirestoreNotificationRepository.ts");

const sam = { uid: "sam", name: "Sam", initials: "S" };
let calls;
let exists;
let listed;
let commits;
beforeEach(() => {
  calls = [];
  exists = new Set();
  listed = [];
  commits = 0;
  globalThis.inboxDb = {
    set: async (ref, data) => {
      if (exists.has(ref.path)) {
        throw Object.assign(new Error("denied"), { code: "permission-denied" });
      }
      calls.push({ type: "set", ref, data });
    },
    list: async () => {
      const docs = listed.splice(0, 400).map((id) => ({
        id,
        ref: { path: `users/me/notifications/${id}` },
      }));
      return { docs, size: docs.length, empty: docs.length === 0 };
    },
    listen: (request, next, error) => {
      calls.push({ type: "listen", request, next, error });
      return () => calls.push({ type: "unsubscribe" });
    },
    batch: () => ({
      update: (ref, data) => calls.push({ type: "update", ref, data }),
      delete: (ref) => calls.push({ type: "delete", ref }),
      commit: async () => {
        commits++;
      },
    }),
  };
});

test("an alert is written into the recipient's inbox under its deterministic id", async () => {
  await sendNotification("owner", {
    type: "star",
    actor: sam,
    postId: "p1",
    objectName: "Moon",
  });
  assert.equal(calls[0].ref.path, "users/owner/notifications/star_p1_sam");
  assert.deepEqual(calls[0].data, {
    type: "star",
    actor: sam,
    postId: "p1",
    objectName: "Moon",
    createdAt: "server-time",
    read: false,
  });
});

test("a comment alert is named after the comment and a follow carries no post", async () => {
  await sendNotification("owner", {
    type: "comment",
    actor: sam,
    postId: "p1",
    objectName: "Moon",
    commentId: "c9",
  });
  await sendNotification("owner", { type: "follow", actor: sam, postId: "ignored" });
  assert.equal(calls[0].ref.path, "users/owner/notifications/comment_c9");
  assert.equal(calls[0].data.postId, "p1");
  assert.equal(calls[1].ref.path, "users/owner/notifications/follow_sam");
  assert.equal(calls[1].data.postId, null);
  assert.equal(calls[1].data.objectName, null);
});

test("only the actor's uid, name and initials are written", async () => {
  await sendNotification("owner", {
    type: "follow",
    actor: { ...sam, rank: "Captain" },
  });
  assert.deepEqual(calls[0].data.actor, sam);
});

test("nobody is alerted about their own action", async () => {
  await sendNotification("sam", { type: "follow", actor: sam });
  assert.deepEqual(calls, []);
});

test("an alert that cannot be named is refused before anything is written", async () => {
  await assert.rejects(sendNotification("owner", { type: "star", actor: sam }));
  await assert.rejects(
    sendNotification("owner", { type: "comment", actor: sam, postId: "p1" }),
  );
  assert.deepEqual(calls, []);
});

test("a repeat is rejected by the rules and rejects the call without a second alert", async () => {
  const input = { type: "follow", actor: sam };
  await sendNotification("owner", input);
  exists.add("users/owner/notifications/follow_sam");
  await assert.rejects(sendNotification("owner", input), {
    code: "permission-denied",
  });
  assert.equal(calls.length, 1);
});

test("the inbox listens to the newest 50 and drops malformed documents", () => {
  const seen = [];
  const errors = [];
  const stop = listenNotifications("me", (items) => seen.push(items), (e) => errors.push(e));
  const { request, next, error } = calls[0];
  assert.equal(request.path, "users/me/notifications");
  assert.deepEqual(request.parts, [
    { type: "orderBy", field: "createdAt", direction: "desc" },
    { type: "limit", count: 50 },
  ]);
  const options = [];
  const entry = (id, data) => ({
    id,
    data: (option) => {
      options.push(option);
      return data;
    },
  });
  next({
    docs: [
      entry("follow_sam", {
        type: "follow",
        actor: sam,
        postId: null,
        objectName: null,
        createdAt: 7,
        read: false,
      }),
      entry("broken", { type: "nonsense" }),
    ],
  });
  assert.deepEqual(
    seen[0].map((item) => item.id),
    ["follow_sam"],
  );
  assert.deepEqual(options, [
    { serverTimestamps: "estimate" },
    { serverTimestamps: "estimate" },
  ]);
  error(new Error("denied"));
  assert.equal(errors.length, 1);
  stop();
  assert.equal(calls.at(-1).type, "unsubscribe");
});

test("marking read and clearing each write one batch, deduplicated and capped at 50", async () => {
  await markNotificationsRead("me", ["a", "b", "a"]);
  assert.deepEqual(
    calls.map((call) => [call.type, call.ref.path, call.data]),
    [
      ["update", "users/me/notifications/a", { read: true }],
      ["update", "users/me/notifications/b", { read: true }],
    ],
  );
  assert.equal(commits, 1);
  calls.length = 0;
  const many = Array.from({ length: 80 }, (_, index) => `n${index}`);
  await clearNotifications("me", many);
  assert.equal(calls.length, 50);
  assert.ok(calls.every((call) => call.type === "delete"));
  assert.equal(commits, 2);
  await clearNotifications("me", []);
  await markNotificationsRead("me", []);
  assert.equal(commits, 2);
});

test("deleting the whole inbox sweeps every page", async () => {
  listed = Array.from({ length: 450 }, (_, index) => `n${index}`);
  await deleteAllNotifications("me");
  assert.equal(calls.filter((call) => call.type === "delete").length, 450);
  assert.equal(commits, 2);
  calls.length = 0;
  await deleteAllNotifications("me");
  assert.deepEqual(calls, []);
});
