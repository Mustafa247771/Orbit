import assert from "node:assert/strict";
import test from "node:test";
import "./helpers/register-source-aliases.mjs";
import { mockModule } from "./helpers/mock-modules.mjs";

const state = { sightings: [] };
globalThis.achievementStatsTest = state;
mockModule(
  "@/features/sightings/model/LocalSightingRepository",
  `export const listSightings = async () => globalThis.achievementStatsTest.sightings;`,
);
mockModule(
  "@/core/storage/cloudDoc",
  `export const readAccountDoc = async () => ({ initialized: true, value: [] });`,
);
mockModule(
  "@/core/satellites/TrackingRepository",
  `export const readTracking = async () => ({ initialized: true, preferences: { trackedIds: [] } });`,
);
mockModule(
  "@/features/community/model/FirestoreCommunityRepository",
  `export const countPostsByAuthor = async () => 0;`,
);
mockModule("@/features/apod/model/apodFavorites", `export const parseFavorites = (value) => value;`);

const { loadAchievementStats } = await import(
  "../src/features/achievements/model/achievementStats.ts"
);
const { EMPTY_STATS } = await import("../src/features/achievements/model/badges.ts");

const iss = { objectId: "25544", observedAt: "2026-12-01T12:00:00" };

test("an empty journal on another phone keeps the saved sighting counts", async () => {
  const saved = { ...EMPTY_STATS, sightings: 4, issSightings: 3, nightSightings: 1 };
  const { stats } = await loadAchievementStats("u", saved);
  assert.equal(stats.sightings, 4);
  assert.equal(stats.issSightings, 3);
  assert.equal(stats.nightSightings, 1);
});

test("a longer local journal raises the saved sighting counts", async () => {
  state.sightings = [iss, iss];
  const { stats } = await loadAchievementStats("u", { ...EMPTY_STATS, sightings: 1, issSightings: 1 });
  assert.equal(stats.sightings, 2);
  assert.equal(stats.issSightings, 2);
});
