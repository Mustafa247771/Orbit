import { useAchievements } from "./AchievementsProvider";

/** The rank line and badge count other screens show. */
export function useRankSummary() {
  const { rank, earnedCount } = useAchievements();
  return { rank: `${rank.title} · Lv ${rank.level}`, badgesEarned: earnedCount };
}
