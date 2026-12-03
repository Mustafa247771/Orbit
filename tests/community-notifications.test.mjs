import "./helpers/register-source-aliases.mjs";
import assert from "node:assert/strict";
import test from "node:test";

const { notificationId, notificationText, parseNotification } =
  await import("../src/features/community/model/notificationTypes.ts");

const stored = (extra = {}) => ({
  type: "star",
  actor: { uid: "sam", name: "Sam", initials: "S" },
  postId: "post-1",
  objectName: "Moon",
  createdAt: { toMillis: () => 1_700_000_000_000 },
  read: false,
  ...extra,
});

test("a stored alert is read into the view shape, with the timestamp in milliseconds", () => {
  assert.deepEqual(parseNotification("star_post-1_sam", stored()), {
    id: "star_post-1_sam",
    type: "star",
    actor: { uid: "sam", name: "Sam", initials: "S" },
    postId: "post-1",
    objectName: "Moon",
    createdAt: 1_700_000_000_000,
    read: false,
  });
  assert.equal(parseNotification("a", stored({ createdAt: 5 })).createdAt, 5);
});

test("a follow has no post, and a missing post or object name reads as null", () => {
  const follow = parseNotification(
    "follow_sam",
    stored({ type: "follow", postId: null, objectName: null }),
  );
  assert.equal(follow.postId, null);
  assert.equal(follow.objectName, null);
  const bare = parseNotification("follow_sam", {
    ...stored({ type: "follow" }),
    postId: undefined,
    objectName: undefined,
  });
  assert.equal(bare.postId, null);
  assert.equal(bare.objectName, null);
  assert.equal(parseNotification("a", stored({ objectName: "" })).objectName, null);
});

test("an actor's extra fields are dropped", () => {
  const actor = { uid: "sam", name: "Sam", initials: "S", rank: "Captain" };
  assert.deepEqual(parseNotification("a", stored({ actor })).actor, {
    uid: "sam",
    name: "Sam",
    initials: "S",
  });
});

test("malformed documents are dropped", () => {
  const cases = [
    null,
    undefined,
    "text",
    [],
    {},
    stored({ type: "like" }),
    stored({ type: undefined }),
    stored({ actor: null }),
    stored({ actor: "sam" }),
    stored({ actor: { uid: "", name: "Sam", initials: "S" } }),
    stored({ actor: { uid: "sam", name: "  ", initials: "S" } }),
    stored({ actor: { uid: "sam", name: "Sam" } }),
    stored({ actor: { uid: 5, name: "Sam", initials: "S" } }),
    stored({ postId: 7 }),
    stored({ objectName: {} }),
    stored({ postId: null }),
    stored({ type: "comment", postId: "" }),
    stored({ createdAt: null }),
    stored({ createdAt: undefined }),
    stored({ createdAt: "yesterday" }),
    stored({ createdAt: NaN }),
    stored({ createdAt: { toMillis: () => "soon" } }),
    stored({ read: "no" }),
    stored({ read: undefined }),
  ];
  for (const data of cases) {
    assert.equal(parseNotification("id", data), null, JSON.stringify(data));
  }
  assert.equal(parseNotification("", stored()), null);
});

test("ids say who did what to what", () => {
  assert.equal(
    notificationId({ type: "star", postId: "p1", actorUid: "sam" }),
    "star_p1_sam",
  );
  assert.equal(notificationId({ type: "comment", commentId: "c9" }), "comment_c9");
  assert.equal(notificationId({ type: "follow", actorUid: "sam" }), "follow_sam");
});

test("the same actor and target always give the same id, a different one never does", () => {
  const star = (postId, actorUid) =>
    notificationId({ type: "star", postId, actorUid });
  assert.equal(star("p1", "sam"), star("p1", "sam"));
  assert.notEqual(star("p1", "sam"), star("p2", "sam"));
  assert.notEqual(star("p1", "sam"), star("p1", "kim"));
});

test("alert text reads naturally, with or without an object name", () => {
  const alert = (type, objectName) =>
    parseNotification("id", stored({ type, objectName }));
  assert.equal(notificationText(alert("star", "Moon")), "Sam starred your Moon sighting");
  assert.equal(
    notificationText(alert("comment", "Moon")),
    "Sam commented on your Moon sighting",
  );
  assert.equal(
    notificationText(alert("follow", null)),
    "Sam started following you",
  );
  assert.equal(notificationText(alert("star", null)), "Sam starred your sighting");
  assert.equal(
    notificationText(alert("comment", null)),
    "Sam commented on your sighting",
  );
});
