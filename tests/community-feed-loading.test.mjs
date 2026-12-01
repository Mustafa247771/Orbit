import { mountHook, flush } from "./helpers/hook-host.mjs";
import { mockModule } from "./helpers/mock-modules.mjs";
import assert from "node:assert/strict";
import test from "node:test";

mockModule(
  "./FirestoreCommunityRepository",
  `
export const listPosts = (...args) => globalThis.communityFeed(...args);
`,
);
mockModule(
  "../model/feedCache",
  `
export const readFeedCache = async () => [];
export const writeFeedCache = async () => {};
`,
);
const { useFeedPages } =
  await import("../src/features/community/viewmodels/useFeedPages.ts");
const post = (id, latitude = 0, uid = "a") => ({
  id,
  author: { uid },
  latitude,
  longitude: 0,
});
const query = {
  uid: "me",
  scope: "nearby",
  latitude: 0,
  longitude: 0,
  followingIds: [],
  ready: true,
  followingError: null,
};

test("a nearby feed continues beyond an empty visible candidate page", async () => {
  const cursors = [];
  globalThis.communityFeed = async (_scope, options) => {
    cursors.push(options.cursor);
    return options.cursor === null
      ? { posts: [post("outside", 2)], cursor: "next" }
      : { posts: [post("inside")], cursor: null };
  };
  const hook = mountHook(useFeedPages, [query]);
  hook.render();
  await flush();
  assert.deepEqual(cursors, [null, "next"]);
  assert.deepEqual(
    hook.render().state.posts.map((item) => item.id),
    ["inside"],
  );
  assert.equal(hook.render().state.cursor, null);
  hook.unmount();
});

test("changing follows invalidates an outstanding page and restarts at the first page", async () => {
  const old = Promise.withResolvers();
  const requests = [];
  globalThis.communityFeed = (_scope, options) => {
    requests.push(options);
    if (options.followingUids[0] === "a") return old.promise;
    return Promise.resolve({
      posts: [post("new", 0, "b")],
      cursor: "b-page-2",
    });
  };
  const hook = mountHook(useFeedPages, [
    { ...query, scope: "following", followingIds: ["a"] },
  ]);
  hook.render();
  hook.render({ ...query, scope: "following", followingIds: ["b"] });
  await flush();
  old.resolve({ posts: [post("old")], cursor: "a-page-2" });
  await flush();
  assert.deepEqual(
    requests.map((item) => item.cursor),
    [null, null],
  );
  assert.deepEqual(
    hook.render().state.posts.map((item) => item.id),
    ["new"],
  );
  hook.render().loadMore();
  await flush();
  assert.equal(requests.at(-1).cursor, "b-page-2");
  assert.deepEqual(requests.at(-1).followingUids, ["b"]);
  hook.unmount();
});

test("reordering the same follows keeps the current cursor", async () => {
  const requests = [];
  globalThis.communityFeed = async (_scope, options) => {
    requests.push(options);
    return { posts: [post("first")], cursor: "next" };
  };
  const hook = mountHook(useFeedPages, [
    { ...query, scope: "following", followingIds: ["a", "b"] },
  ]);
  hook.render();
  await flush();
  hook.render({ ...query, scope: "following", followingIds: ["b", "a"] });
  assert.equal(requests.length, 1);
  assert.equal(hook.render().state.cursor, "next");
  hook.unmount();
});

test("returning to an earlier following set also starts with its first page", async () => {
  const requests = [];
  globalThis.communityFeed = async (_scope, options) => {
    requests.push(options);
    return {
      posts: [post(options.followingUids[0], 0, options.followingUids[0])],
      cursor: "next",
    };
  };
  const a = { ...query, scope: "following", followingIds: ["a"] };
  const hook = mountHook(useFeedPages, [a]);
  hook.render();
  await flush();
  hook.render({ ...a, followingIds: ["b"] });
  await flush();
  hook.render(a);
  await flush();
  assert.deepEqual(
    requests.map((item) => item.cursor),
    [null, null, null],
  );
  assert.deepEqual(
    hook.render().state.posts.map((item) => item.id),
    ["a"],
  );
  hook.unmount();
});
