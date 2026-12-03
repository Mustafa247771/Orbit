import "./helpers/register-source-aliases.mjs";
import assert from "node:assert/strict";
import test from "node:test";

const {
  collectArrivals,
  communityAlert,
  notificationsErrorMessage,
  NOTIFICATIONS_NOT_SET_UP,
  unreadIds,
  visibleNotifications,
} = await import("../src/features/community/model/notificationFeed.ts");

const ALL_ON = { communityLikes: true, communityComments: true, communityFollows: true };

const alert = (id, type, createdAt, extra = {}) => ({
  id,
  type,
  actor: { uid: "sam", name: "Sam", initials: "S" },
  postId: type === "follow" ? null : "post-1",
  objectName: type === "follow" ? null : "Moon",
  createdAt,
  read: false,
  ...extra,
});
const star = (id, createdAt, extra) => alert(id, "star", createdAt, extra);
const comment = (id, createdAt, extra) => alert(id, "comment", createdAt, extra);
const follow = (id, createdAt, extra) => alert(id, "follow", createdAt, extra);

const idsOf = (items) => items.map((item) => item.id);

test("each switch hides only its own kind and keeps the order", () => {
  const items = [follow("f", 5), comment("c", 4), star("s", 3), star("s2", 2)];

  assert.deepEqual(idsOf(visibleNotifications(items, ALL_ON)), ["f", "c", "s", "s2"]);
  assert.deepEqual(
    idsOf(visibleNotifications(items, { ...ALL_ON, communityLikes: false })),
    ["f", "c"],
  );
  assert.deepEqual(
    idsOf(visibleNotifications(items, { ...ALL_ON, communityComments: false })),
    ["f", "s", "s2"],
  );
  assert.deepEqual(
    idsOf(visibleNotifications(items, { ...ALL_ON, communityFollows: false })),
    ["c", "s", "s2"],
  );
  assert.deepEqual(
    visibleNotifications(items, {
      communityLikes: false,
      communityComments: false,
      communityFollows: false,
    }),
    [],
  );
});

test("unreadIds lists the unread alerts only", () => {
  assert.deepEqual(unreadIds([star("a", 3), star("b", 2, { read: true }), follow("c", 1)]), ["a", "c"]);
  assert.deepEqual(unreadIds([]), []);
});

test("the first snapshot is the inbox as it was: nothing arrives", () => {
  const first = collectArrivals(null, [star("a", 2), follow("b", 1)]);

  assert.deepEqual(first.arrivals, []);
  assert.deepEqual([...first.state.known].sort(), ["a", "b"]);
  assert.equal(collectArrivals(null, []).state.since, 0);
});

test("a later unread alert arrives once, however often the snapshot repeats", () => {
  let { state } = collectArrivals(null, [star("a", 10)]);

  const second = collectArrivals(state, [comment("b", 20), star("a", 10)]);
  assert.deepEqual(idsOf(second.arrivals), ["b"]);
  state = second.state;

  assert.deepEqual(collectArrivals(state, [comment("b", 20), star("a", 10)]).arrivals, []);
  // Reading it changes the snapshot, not the verdict.
  assert.deepEqual(
    collectArrivals(state, [comment("b", 20, { read: true }), star("a", 10)]).arrivals,
    [],
  );
});

test("alerts that are already read, or that come in a batch, are judged one by one", () => {
  const { state } = collectArrivals(null, [star("a", 10)]);

  const next = collectArrivals(state, [
    follow("d", 40),
    comment("c", 30, { read: true }),
    star("b", 20),
    star("a", 10),
  ]);

  assert.deepEqual(idsOf(next.arrivals), ["d", "b"]);
});

test("an id that left the inbox and returns never arrives twice", () => {
  const first = collectArrivals(null, [star("a", 10)]);
  const arrived = collectArrivals(first.state, [star("b", 20), star("a", 10)]);
  const cleared = collectArrivals(arrived.state, [star("a", 10)]);
  const again = collectArrivals(cleared.state, [star("b", 30), star("a", 10)]);

  assert.deepEqual(idsOf(arrived.arrivals), ["b"]);
  assert.deepEqual(again.arrivals, []);
});

test("clearing pulls older alerts into the newest-50 window: they are not arrivals", () => {
  const inbox = Array.from({ length: 50 }, (_, index) => star(`new-${index}`, 1000 - index));
  const first = collectArrivals(null, inbox);

  const afterClear = collectArrivals(first.state, [
    ...inbox.slice(1),
    star("old-1", 900),
  ]);

  assert.deepEqual(afterClear.arrivals, []);
  assert.equal(first.state.since, 1000);
  assert.deepEqual(
    idsOf(collectArrivals(afterClear.state, [star("fresh", 1001), ...inbox.slice(1)]).arrivals),
    ["fresh"],
  );
});

test("every id is remembered whatever its kind, so a later switch-on stays silent", () => {
  const { state } = collectArrivals(null, [star("a", 10)]);
  const arrived = collectArrivals(state, [follow("f", 20), star("a", 10)]);

  assert.deepEqual(idsOf(arrived.arrivals), ["f"]);
  assert.ok(arrived.state.known.has("f"));
  assert.deepEqual(
    collectArrivals(arrived.state, [follow("f", 20), star("a", 10)]).arrivals,
    [],
  );
});

test("the local alert says what the inbox says and opens the community", () => {
  assert.deepEqual(communityAlert(star("star_post-1_sam", 1)), {
    id: "orbit:community:star_post-1_sam",
    title: "Orbit",
    body: "Sam starred your Moon sighting",
    href: "/community",
  });
  assert.equal(communityAlert(follow("follow_sam", 1)).body, "Sam started following you");
});

test("the inbox being refused reads as not set up, other failures as the usual messages", () => {
  assert.equal(notificationsErrorMessage({ code: "permission-denied" }), NOTIFICATIONS_NOT_SET_UP);
  assert.equal(notificationsErrorMessage({ code: "firestore/permission-denied" }), NOTIFICATIONS_NOT_SET_UP);
  assert.equal(NOTIFICATIONS_NOT_SET_UP, "Notifications are not set up yet. Try again later.");
  assert.match(notificationsErrorMessage({ code: "unavailable" }), /Check your connection/);
  assert.match(notificationsErrorMessage(new Error("boom")), /try again/i);
});
