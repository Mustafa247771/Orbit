import { flush, mountHook } from "./helpers/hook-host.mjs";
import { mockModule } from "./helpers/mock-modules.mjs";
import assert from "node:assert/strict";
import test, { beforeEach } from "node:test";

mockModule("react-native", "export const Share = { share: async () => {} };");
mockModule(
  "../model/FirestoreCommunityRepository",
  `
export const deletePost = (...args) => globalThis.notifyHooks.deletePost(...args);
export const setEngagement = (...args) => globalThis.notifyHooks.setEngagement(...args);
export const addComment = (...args) => globalThis.notifyHooks.addComment(...args);
export const deleteComment = async () => {};
export const listComments = async () => [];
export const getPost = (...args) => globalThis.notifyHooks.getPost(...args);
`,
);
mockModule(
  "./FirestoreNotificationRepository",
  `export const sendNotification = (...args) => globalThis.notifyHooks.send(...args);`,
);
mockModule(
  "@/viewmodels/useAccountSet",
  `export const useAccountSet = () => globalThis.notifyHooks.followSet;`,
);
const { useFeedActions } =
  await import("../src/features/community/viewmodels/useFeedActions.ts");
const { useComments } =
  await import("../src/features/community/viewmodels/useComments.ts");
const { useFollowing } =
  await import("../src/features/community/viewmodels/useFollowing.ts");

const me = { uid: "me", name: "Me", initials: "M" };
const sam = { ...me, uid: "sam", name: "Sam", initials: "S" };
const post = (id, authorUid = "owner", extra = {}) => ({
  id,
  author: { uid: authorUid, name: "Author", initials: "A", rank: "Observer" },
  objectName: "Moon",
  starredBy: [],
  seenBy: [],
  ...extra,
});

let sent;
let setEngagementCalls;
let errors;
beforeEach(() => {
  sent = [];
  setEngagementCalls = 0;
  errors = [];
  globalThis.notifyHooks = {
    send: async (...args) => {
      sent.push(args);
    },
    setEngagement: async () => {
      setEngagementCalls++;
    },
    deletePost: async () => {},
    addComment: async (postId) => ({ id: "c1", postId }),
    getPost: async (postId) => post(postId),
  };
});

function starActions(posts, actor = me, uid = "me") {
  const hook = mountHook(useFeedActions, [
    uid,
    posts,
    () => {},
    (error) => errors.push(error),
    actor,
  ]);
  return hook.render();
}

test("starring someone else's sighting alerts its author once", async () => {
  starActions([post("p1")]).toggleStar("p1");
  await flush();
  assert.equal(setEngagementCalls, 1);
  assert.deepEqual(sent, [
    ["owner", { type: "star", actor: me, postId: "p1", objectName: "Moon" }],
  ]);
});

test("removing a star, marking seen, a missing actor or your own post alert nobody", async () => {
  starActions([post("p1", "owner", { starredBy: ["me"] })]).toggleStar("p1");
  starActions([post("p2")]).toggleSeen("p2");
  starActions([post("p3")], null).toggleStar("p3");
  starActions([post("p4", "me")]).toggleStar("p4");
  await flush();
  assert.equal(setEngagementCalls, 4);
  assert.deepEqual(sent, []);
});

test("a star that could not be saved alerts nobody and reports the error", async () => {
  globalThis.notifyHooks.setEngagement = async () => {
    throw Object.assign(new Error("offline"), { code: "unavailable" });
  };
  starActions([post("p1")]).toggleStar("p1");
  await flush();
  assert.deepEqual(sent, []);
  assert.equal(errors.length, 2);
  assert.equal(errors[0], null);
  assert.match(errors[1], /connection/);
});

test("a failing alert never reports an error or undoes the star", async () => {
  for (const send of [
    async () => {
      throw new Error("denied");
    },
    () => {
      throw new Error("broken");
    },
  ]) {
    globalThis.notifyHooks.send = send;
    errors = [];
    starActions([post("p1")]).toggleStar("p1");
    await flush();
    assert.deepEqual(errors, [null]);
  }
});

function mountComments(posts, actor = me) {
  const hook = mountHook(useComments, [
    { ...me, rank: "Observer" },
    () => {},
    posts,
    actor,
  ]);
  hook.render().open("p1");
  return hook;
}

async function postComment(hook) {
  await flush();
  hook.render().setText("Lovely");
  hook.render().add();
  await flush();
  return hook.render();
}

test("commenting alerts the post's author with the new comment's id", async () => {
  const comments = await postComment(mountComments([post("p1")]));
  assert.equal(comments.items.length, 1);
  assert.deepEqual(sent, [
    [
      "owner",
      {
        type: "comment",
        actor: me,
        postId: "p1",
        objectName: "Moon",
        commentId: "c1",
      },
    ],
  ]);
});

test("commenting on your own sighting, or without an actor, alerts nobody", async () => {
  assert.equal((await postComment(mountComments([post("p1", "me")]))).items.length, 1);
  assert.equal((await postComment(mountComments([post("p1")], null))).items.length, 1);
  assert.deepEqual(sent, []);
});

test("a post opened from an alert is fetched, shown and its author alerted", async () => {
  const comments = await postComment(mountComments([]));
  assert.equal(comments.post.id, "p1");
  assert.equal(sent[0][0], "owner");
});

test("a post that is gone says so instead of showing an empty thread", async () => {
  globalThis.notifyHooks.getPost = async () => {
    throw Object.assign(new Error("gone"), { code: "not-found" });
  };
  const hook = mountComments([]);
  await flush();
  assert.match(hook.render().error, /no longer available/);
});

test("a comment that could not be saved alerts nobody", async () => {
  globalThis.notifyHooks.addComment = async () => {
    throw new Error("denied");
  };
  const comments = await postComment(mountComments([post("p1")]));
  assert.equal(comments.items.length, 0);
  assert.ok(comments.error);
  assert.deepEqual(sent, []);
});

test("a failing alert leaves the comment posted and shows no error", async () => {
  globalThis.notifyHooks.send = async () => {
    throw new Error("denied");
  };
  const comments = await postComment(mountComments([post("p1")]));
  assert.equal(comments.items.length, 1);
  assert.equal(comments.error, null);
});

function mountFollowing({ items = [], accepted = true, actor = me } = {}) {
  const toggles = [];
  globalThis.notifyHooks.followSet = {
    items,
    loaded: true,
    error: null,
    retry: () => {},
    toggle: (id) => {
      toggles.push(id);
      return accepted;
    },
  };
  const hook = mountHook(useFollowing, ["me", actor]);
  return { toggle: hook.render().toggle, toggles };
}

test("following someone alerts them", async () => {
  const { toggle, toggles } = mountFollowing();
  toggle("sam");
  await flush();
  assert.deepEqual(toggles, ["sam"]);
  assert.deepEqual(sent, [["sam", { type: "follow", actor: me }]]);
});

test("unfollowing, a refused change, yourself or a missing actor alert nobody", async () => {
  mountFollowing({ items: ["sam"] }).toggle("sam");
  mountFollowing({ accepted: false }).toggle("sam");
  const own = mountFollowing();
  own.toggle("me");
  mountFollowing({ actor: null }).toggle("sam");
  await flush();
  assert.deepEqual(own.toggles, []);
  assert.deepEqual(sent, []);
});

test("a failing follow alert changes nothing for the user", async () => {
  globalThis.notifyHooks.send = () => {
    throw new Error("broken");
  };
  const { toggle, toggles } = mountFollowing();
  toggle("sam");
  await flush();
  assert.deepEqual(toggles, ["sam"]);
});
