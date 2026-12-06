import assert from "node:assert/strict";
import test from "node:test";
import { mountHook } from "./helpers/hook-host.mjs";
import { mockModule } from "./helpers/mock-modules.mjs";

globalThis.achievementsVmTest = { value: null };
mockModule(
  "expo-router",
  `export const useFocusEffect = () => {};`,
);
mockModule(
  "react-native",
  `export const Share = { share: async () => {} };`,
);
mockModule(
  "./AchievementsProvider",
  `export const useAchievements = () => globalThis.achievementsVmTest.value;`,
);

const { useAchievementsViewModel } =
  await import("../src/features/achievements/viewmodels/useAchievementsViewModel.ts");
const { EMPTY_STATS, evaluateBadges, rankFor } =
  await import("../src/features/achievements/model/badges.ts");

function achievements({ xp, stats = {}, earned = {} }) {
  const { badges } = evaluateBadges(
    { ...EMPTY_STATS, ...stats },
    earned,
    new Date("2026-01-01T00:00:00Z"),
  );
  return {
    badges,
    rank: rankFor(xp),
    stats: { ...EMPTY_STATS, ...stats },
    earnedCount: badges.filter((badge) => badge.earnedAt).length,
    loading: false,
    error: null,
    warning: null,
    refresh() {},
  };
}

test("rank view formats the Stargazer rank at 150 XP", () => {
  globalThis.achievementsVmTest.value = achievements({ xp: 150 });
  const hook = mountHook(useAchievementsViewModel);
  const vm = hook.render();
  assert.deepEqual(vm.rank, {
    level: "2",
    title: "Stargazer",
    xpLabel: "150 / 400 XP",
    hint: "250 XP to Orbiter",
  });
  hook.unmount();
});

test("rank view at the highest rank shows total XP and the top-rank hint", () => {
  globalThis.achievementsVmTest.value = achievements({ xp: 920 });
  const hook = mountHook(useAchievementsViewModel);
  const vm = hook.render();
  assert.equal(vm.rank.xpLabel, "920 XP");
  assert.equal(vm.rank.hint, "You reached the highest rank.");
  assert.equal(vm.rank.title, "Voyager");
  hook.unmount();
});

test("a badge's details list progress, reward and tier", () => {
  globalThis.achievementsVmTest.value = achievements({
    xp: 0,
    stats: { issSightings: 3 },
  });
  const hook = mountHook(useAchievementsViewModel);
  const vm = hook.render();
  const badge = vm.badges.find((item) => item.id === "iss-spotter");
  assert.equal(badge.state, "progress");
  assert.deepEqual(badge.details, [
    { label: "Progress", value: "3 / 5" },
    { label: "Reward", value: "+200 XP" },
    { label: "Tier", value: "Gold" },
  ]);
  hook.unmount();
});
