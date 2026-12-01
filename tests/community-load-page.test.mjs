import { mockModule } from "./helpers/mock-modules.mjs";
import assert from "node:assert/strict";
import test from "node:test";

mockModule(
  "./FirestoreCommunityRepository",
  `export const listPosts = (...args) => globalThis.communityList(...args);`,
);
const { loadFeedPage } =
  await import("../src/features/community/model/loadFeedPage.ts");

const here = { latitude: 0, longitude: 0 };
const query = { uid: "me", cursor: null, followingIds: [], location: here };
const post = (id, latitude) => ({ id, author: { uid: "a" }, latitude, longitude: 0 });

test("a nearby feed stops after a few empty pages and hands back the cursor", async () => {
  let requests = 0;
  globalThis.communityList = async () => {
    requests++;
    return { posts: [post(`far-${requests}`, 40)], cursor: `page-${requests}` };
  };
  const page = await loadFeedPage("nearby", query);
  assert.equal(requests, 5);
  assert.deepEqual(page.posts, []);
  assert.equal(page.cursor, "page-5");
});

test("other feeds make one request and keep what the server sent", async () => {
  let requests = 0;
  globalThis.communityList = async () => {
    requests++;
    return { posts: [post("a", 40)], cursor: "next" };
  };
  const page = await loadFeedPage("global", { ...query, location: null });
  assert.equal(requests, 1);
  assert.deepEqual(page.posts.map((item) => item.id), ["a"]);
  assert.equal(page.cursor, "next");
});
