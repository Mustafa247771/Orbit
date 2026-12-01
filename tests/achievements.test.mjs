import "./helpers/register-source-aliases.mjs";
import assert from "node:assert/strict";
import test from "node:test";

const { BADGES, EMPTY_STATS, badgeAlert, evaluateBadges, rankFor, sightingStats, totalXp } =
  await import("../src/features/achievements/model/badges.ts");
const { parseAchievements } = await import(
  "../src/features/achievements/model/achievementsParsing.ts"
);
const { createTrailingThrottle } = await import("../src/core/async/trailingThrottle.ts");
const { parseAccountProfile } = await import("../src/features/profile/model/profileValidation.ts");

const NOW = new Date("2026-12-01T12:00:00Z");
const stats = (patch) => ({ ...EMPTY_STATS, ...patch });
const byId = (badges, id) => badges.find((badge) => badge.id === id);

test("progress counts toward the goal and stops at it", () => {
  const { badges, newlyEarned } = evaluateBadges(stats({ issSightings: 3 }), {}, NOW);
  const iss = byId(badges, "iss-spotter");

  assert.equal(iss.progress, 3);
  assert.equal(iss.goal, 5);
  assert.equal(iss.earnedAt, null);
  assert.deepEqual(newlyEarned, []);
  assert.equal(byId(evaluateBadges(stats({ apodFavorites: 9 }), {}, NOW).badges, "apod-collector").progress, 5);
});

test("a badge is newly earned once, then stays earned", () => {
  const first = evaluateBadges(stats({ sightings: 1 }), {}, NOW);
  assert.deepEqual(first.newlyEarned, ["first-light"]);
  assert.equal(first.earned["first-light"], NOW.toISOString());

  const again = evaluateBadges(stats({ sightings: 2 }), first.earned, new Date("2027-01-01"));
  assert.deepEqual(again.newlyEarned, []);
  assert.equal(again.earned["first-light"], NOW.toISOString());
});

test("an earned badge stays earned when its stat drops", () => {
  const { earned } = evaluateBadges(stats({ posts: 10 }), {}, NOW);
  const after = evaluateBadges(stats({ posts: 2 }), earned, NOW);
  const shutterbug = byId(after.badges, "shutterbug");

  assert.equal(shutterbug.earnedAt, NOW.toISOString());
  assert.equal(shutterbug.progress, shutterbug.goal);
  assert.deepEqual(after.newlyEarned, []);
});

test("several badges can be earned together", () => {
  const { newlyEarned } = evaluateBadges(
    stats({ sightings: 5, issSightings: 5, trackedSatellites: 5 }),
    {},
    NOW,
  );
  assert.deepEqual(new Set(newlyEarned), new Set(["first-light", "iss-spotter", "satellite-keeper"]));
});

test("ISS and night rules read the sighting object and local hour", () => {
  const local = (hour) => new Date(2026, 10, 20, hour, 30).toISOString();
  const counted = sightingStats([
    { objectId: "25544", observedAt: local(0) },
    { objectId: "25544", observedAt: local(3) },
    { objectId: "satellite", observedAt: local(4) },
    { objectId: "other", observedAt: local(23) },
  ]);

  assert.deepEqual(counted, { sightings: 4, issSightings: 2, nightSightings: 2 });
  assert.equal(sightingStats([{ objectId: "25544", observedAt: "not a date" }]).nightSightings, 0);
});

test("ranks follow the total XP of earned badges", () => {
  const thresholds = [
    [0, "Observer", 1],
    [149, "Observer", 1],
    [150, "Stargazer", 2],
    [399, "Stargazer", 2],
    [400, "Orbiter", 3],
    [650, "Navigator", 4],
    [920, "Voyager", 5],
  ];
  for (const [xp, title, level] of thresholds) {
    assert.deepEqual([rankFor(xp).title, rankFor(xp).level], [title, level], `xp ${xp}`);
  }

  assert.equal(rankFor(0).nextTitle, "Stargazer");
  assert.equal(rankFor(0).nextXp, 150);
  assert.equal(rankFor(920).nextTitle, null);
  const allEarned = Object.fromEntries(BADGES.map((badge) => [badge.id, NOW.toISOString()]));
  assert.equal(totalXp(allEarned), 920);
});

test("badge notifications name one badge or count several", () => {
  assert.equal(badgeAlert([]), null);
  const one = badgeAlert(["first-light"]);
  assert.equal(one.title, "Badge earned: First Light");
  assert.equal(one.body, BADGES.find((badge) => badge.id === "first-light").description);
  assert.equal(badgeAlert(["first-light", "night-owl"]).title, "2 new badges earned");
});

test("the achievements document parser is total", () => {
  for (const bad of [null, undefined, 7, "x", [], { earned: 5, stats: "no" }]) {
    assert.deepEqual(parseAchievements(bad), { earned: {}, stats: EMPTY_STATS });
  }

  const parsed = parseAchievements({
    earned: { "first-light": "2026-10-14T19:42:00Z", "night-owl": "yesterday", unknown: "2026-10-14T19:42:00Z" },
    stats: { sightings: 3, posts: -1, issSightings: 1.5, apodFavorites: "4", trackedSatellites: 2 },
  });
  assert.deepEqual(parsed.earned, { "first-light": "2026-10-14T19:42:00Z" });
  assert.deepEqual(parsed.stats, { ...EMPTY_STATS, sightings: 3, trackedSatellites: 2 });
});

test("old saved profiles without the badges switch parse to on", () => {
  const old = parseAccountProfile({
    settings: { notifications: { passAlerts: false, launchReminders: true, dailyPicture: false } },
  });
  assert.equal(old.settings.notifications.badges, true);
  assert.equal(old.settings.notifications.passAlerts, false);
  assert.equal(
    parseAccountProfile({ settings: { notifications: { badges: false } } }).settings.notifications.badges,
    false,
  );
});

test("the trailing throttle runs the last trigger once its window ends", async () => {
  const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  let runs = 0;
  const throttle = createTrailingThrottle(async () => {
    runs += 1;
  }, 200);

  throttle.trigger();
  await wait(20);
  assert.equal(runs, 1);

  throttle.trigger();
  throttle.trigger();
  await wait(50);
  assert.equal(runs, 1);
  await wait(250);
  assert.equal(runs, 2);

  throttle.trigger();
  throttle.cancel();
  await wait(250);
  assert.equal(runs, 2);
});
