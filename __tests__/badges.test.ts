import type { AchievementStats } from "@/features/achievements/model/Achievement";
import { EMPTY_STATS, evaluateBadges } from "@/features/achievements/model/badges";

const NOW = new Date("2026-12-01T12:00:00Z");
const stats = (patch: Partial<AchievementStats>): AchievementStats => ({ ...EMPTY_STATS, ...patch });
const badge = (result: ReturnType<typeof evaluateBadges>, id: string) =>
  result.badges.find((item) => item.id === id)!;

describe("evaluateBadges", () => {
  it("reports progress toward a badge goal without earning it early", () => {
    const result = evaluateBadges(stats({ issSightings: 3 }), {}, NOW);

    expect(badge(result, "iss-spotter").progress).toBe(3);
    expect(badge(result, "iss-spotter").earnedAt).toBeNull();
    expect(result.newlyEarned).toEqual([]);
  });

  it("earns a badge once and keeps its first earned date", () => {
    const first = evaluateBadges(stats({ sightings: 1 }), {}, NOW);
    const later = evaluateBadges(stats({ sightings: 2 }), first.earned, new Date("2027-01-01"));

    expect(first.newlyEarned).toEqual(["first-light"]);
    expect(later.newlyEarned).toEqual([]);
    expect(later.earned["first-light"]).toBe(NOW.toISOString());
  });

  it("keeps a badge earned after its stat drops", () => {
    const { earned } = evaluateBadges(stats({ posts: 10 }), {}, NOW);
    const after = evaluateBadges(stats({ posts: 2 }), earned, NOW);

    expect(badge(after, "shutterbug").earnedAt).toBe(NOW.toISOString());
    expect(badge(after, "shutterbug").progress).toBe(badge(after, "shutterbug").goal);
  });
});
