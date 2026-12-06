import { flush, mountHook } from "./helpers/hook-host.mjs";
import { mockModule } from "./helpers/mock-modules.mjs";
import assert from "node:assert/strict";
import test from "node:test";

const post = (id) => ({
  id,
  author: { uid: "other", name: "Other", initials: "O", rank: "R" },
  objectName: "Moon",
  starredBy: [],
  seenBy: [],
  commentCount: 0,
});
const requests = [];
globalThis.fixFeed = async (scope, { cursor }) => {
  requests.push(`${scope}:${cursor ?? "first"}`);
  return cursor
    ? { posts: [post("p2")], cursor: null }
    : { posts: [post("p1")], cursor: "page2" };
};
mockModule("../model/loadFeedPage", "export const loadFeedPage = (...a) => globalThis.fixFeed(...a);");
mockModule(
  "../model/feedCache",
  "export const readFeedCache = async () => []; export const writeFeedCache = async () => {};",
);
mockModule(
  "../model/FirestoreCommunityRepository",
  `
export const addComment = async () => { throw Object.assign(new Error("x"), { code: "unavailable" }); };
export const listComments = async () => [];
export const deleteComment = async () => {};
export const getPost = async () => null;
`,
);
mockModule("../model/notifyQuietly", "export const notifyQuietly = () => {};");

const { useFeedPages } = await import("../src/features/community/viewmodels/useFeedPages.ts");
const { useComments } = await import("../src/features/community/viewmodels/useComments.ts");
const { makePost } = await import("../src/features/community/model/feedPaging.ts");
const { sightingToPostDraft } = await import(
  "../src/features/community/model/sightingToPostDraft.ts"
);
const { validatePostDraft } = await import("../src/features/community/model/postValidation.ts");
const { communityName } = await import("../src/features/community/model/communityName.ts");
const { stripPhotoLocation } = await import("../src/core/media/stripPhotoLocation.ts");

const author = { uid: "me", name: "Me", initials: "M", rank: "R" };
const query = {
  uid: "me",
  scope: "global",
  followingIds: ["other"],
  ready: true,
  followingError: null,
};
const settle = async (hook) => {
  let value;
  for (let i = 0; i < 6; i++) {
    value = hook.render();
    await flush();
  }
  return value;
};
const ids = (feed) => feed.state.posts.map((item) => item.id);

test("an old feed keeps its loaded pages when a post changes", async (t) => {
  t.mock.timers.enable({ apis: ["Date"], now: 1_000_000 });
  requests.length = 0;
  const hook = mountHook(useFeedPages, [query]);
  let feed = await settle(hook);
  feed.loadMore();
  feed = await settle(hook);
  t.mock.timers.tick(61_000);
  feed.editPosts((posts) => posts.map((item) => ({ ...item, commentCount: 1 })));
  feed = await settle(hook);
  assert.deepEqual(ids(feed), ["p1", "p2"]);
  assert.deepEqual(requests, ["global:first", "global:page2"]);
  hook.unmount();
});

test("a post deleted on one tab is gone from the others", async () => {
  const hook = mountHook(useFeedPages, [query]);
  await settle(hook);
  hook.render({ ...query, scope: "following" });
  await settle(hook);
  hook.render(query);
  let feed = await settle(hook);
  feed.editPosts((posts) => posts.filter((item) => item.id !== "p1"));
  hook.render({ ...query, scope: "following" });
  feed = await settle(hook);
  assert.deepEqual(ids(feed), []);
  hook.unmount();
});

test("a new post makes the other tabs load again when shown", async () => {
  const hook = mountHook(useFeedPages, [query]);
  await settle(hook);
  hook.render({ ...query, scope: "following" });
  await settle(hook);
  hook.render(query);
  const feed = await settle(hook);
  requests.length = 0;
  feed.staleOtherTabs();
  hook.render({ ...query, scope: "following" });
  await settle(hook);
  assert.deepEqual(requests, ["following:first"]);
  hook.unmount();
});

test("trying again after a refused comment keeps what was typed", async () => {
  const hook = mountHook(useComments, [author, () => {}, [post("p1")], null]);
  hook.render().open("p1");
  await settle(hook);
  hook.render().setText("A long careful comment");
  hook.render().add();
  let comments = await settle(hook);
  assert.match(comments.error, /connection/);
  comments.retry();
  comments = await settle(hook);
  assert.equal(comments.text, "A long careful comment");
});

test("a post never carries the exact position or a coordinate label", () => {
  const made = makePost(
    author,
    {
      caption: "Bright tonight",
      objectName: "Moon",
      photoUrl: null,
      city: "30.04° N, 31.24° E",
      latitude: 30.044421,
      longitude: 31.235712,
    },
    "id",
  );
  assert.equal(made.latitude, 30);
  assert.equal(made.longitude, 31.2);
  assert.equal(made.city, null);
});

test("a sighting with no caption or a short one can still be posted", () => {
  for (const caption of ["", "  ", "ok", "Wow"]) {
    const draft = sightingToPostDraft({
      id: "s",
      caption,
      objectName: "Moon",
      observedAt: "2026-12-05T10:00:00.000Z",
    });
    assert.deepEqual(validatePostDraft(draft), {}, JSON.stringify(caption));
  }
});

test("a name is cut to the length the rules accept, never inside an emoji", () => {
  assert.equal(communityName("a".repeat(64)), "a".repeat(40));
  assert.equal(communityName(`${"a".repeat(39)}🌙`), "a".repeat(39));
  assert.equal(communityName("  Sam  "), "Sam");
});

// A little-endian JPEG: IFD0 holds Orientation = 6 and a pointer to a GPS block
// with a latitude reference and a latitude stored outside its entry.
function jpegWithGps() {
  const tiff = Buffer.alloc(92);
  tiff.write("II");
  tiff.writeUInt16LE(42, 2);
  tiff.writeUInt32LE(8, 4);
  tiff.writeUInt16LE(2, 8);
  const entry = (at, tag, type, count, value) => {
    tiff.writeUInt16LE(tag, at);
    tiff.writeUInt16LE(type, at + 2);
    tiff.writeUInt32LE(count, at + 4);
    tiff.writeUInt32LE(value, at + 8);
  };
  entry(10, 0x0112, 3, 1, 6);
  entry(22, 0x8825, 4, 1, 38);
  tiff.writeUInt16LE(2, 38);
  entry(40, 0x0001, 2, 2, 0x4e);
  entry(52, 0x0002, 5, 3, 68);
  [30, 1, 2, 1, 39, 1].forEach((value, i) => tiff.writeUInt32LE(value, 68 + i * 4));
  const app1 = Buffer.concat([Buffer.from("Exif\0\0"), tiff]);
  const length = Buffer.alloc(2);
  length.writeUInt16BE(app1.length + 2);
  return Buffer.concat([
    Buffer.from([0xff, 0xd8, 0xff, 0xe1]),
    length,
    app1,
    Buffer.from([0xff, 0xda, 0, 2, 9, 9, 0xff, 0xd9]),
  ]);
}

test("the place a photo was taken is removed, and nothing else", () => {
  const original = jpegWithGps();
  const clean = Buffer.from(stripPhotoLocation(original.toString("base64")), "base64");
  assert.equal(clean.length, original.length);
  const tiff = 12;
  assert.equal(clean.readUInt16LE(tiff + 38), 0, "GPS entry count");
  assert.ok(clean.subarray(tiff + 40, tiff + 92).every((byte) => byte === 0));
  assert.equal(clean.readUInt16LE(tiff + 10 + 8), 6, "orientation kept");
  assert.deepEqual(clean.subarray(-8), original.subarray(-8), "picture data kept");
});

test("an XMP packet naming GPS is blanked, and other files pass through", () => {
  const body = Buffer.from("http://ns.adobe.com/xap/1.0/\0<x:xmpmeta exif:GPSLatitude='30,2N'/>");
  const length = Buffer.alloc(2);
  length.writeUInt16BE(body.length + 2);
  const jpeg = Buffer.concat([
    Buffer.from([0xff, 0xd8, 0xff, 0xe1]),
    length,
    body,
    Buffer.from([0xff, 0xd9]),
  ]);
  const clean = Buffer.from(stripPhotoLocation(jpeg.toString("base64")), "base64");
  assert.equal(clean.length, jpeg.length);
  assert.ok(!clean.includes("GPS"));
  assert.equal(stripPhotoLocation("iVBORw0KGgo="), "iVBORw0KGgo=");
});

test("a HEIC photo loses its place too, wherever the metadata sits", () => {
  const header = Buffer.from("\0\0\0\x18ftypheic");
  const picture = Buffer.alloc(300_000, 7);
  const xmp = Buffer.from("<x:xmpmeta exif:GPSLatitude='30,2N'></x:xmpmeta>");
  const exif = jpegWithGps().subarray(6);
  const original = Buffer.concat([header, picture, exif, xmp]);
  const clean = Buffer.from(stripPhotoLocation(original.toString("base64")), "base64");
  assert.equal(clean.length, original.length);
  const tiff = header.length + picture.length + 6;
  assert.equal(clean.readUInt16LE(tiff + 38), 0, "GPS entry count");
  assert.ok(clean.subarray(tiff + 40, tiff + 92).every((byte) => byte === 0));
  assert.equal(clean.readUInt16LE(tiff + 10 + 8), 6, "orientation kept");
  assert.ok(!clean.includes("GPS"));
  assert.deepEqual(clean.subarray(0, header.length + picture.length), original.subarray(0, header.length + picture.length));
});
