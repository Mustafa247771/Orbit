import { useCallback, useMemo, useState } from "react";
import { Share } from "react-native";

import { formatDate } from "@/core/time/format";
import type { Badge } from "../model/Achievement";
import { useAchievements } from "./AchievementsProvider";

export type BadgeState = "earned" | "progress" | "locked";
export type BadgeView = Badge & {
  state: BadgeState;
  percent: number;
  stateLabel: string;
};

function toView(badge: Badge): BadgeView {
  const percent = Math.min(1, badge.progress / badge.goal);
  if (badge.earnedAt) {
    const date = formatDate(badge.earnedAt);
    return {
      ...badge,
      state: "earned",
      percent,
      stateLabel: `Unlocked · ${date}`,
    };
  }
  if (badge.progress > 0) {
    return {
      ...badge,
      state: "progress",
      percent,
      stateLabel: `In progress · ${badge.progress} of ${badge.goal}`,
    };
  }
  return { ...badge, state: "locked", percent, stateLabel: "Locked" };
}

export function useAchievementsViewModel() {
  const achievements = useAchievements();
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const badges = useMemo(
    () => achievements.badges.map(toView),
    [achievements.badges],
  );
  const almostThere = useMemo(
    () =>
      badges
        .filter((badge) => badge.state === "progress")
        .sort((a, b) => b.percent - a.percent),
    [badges],
  );

  const { rank, stats } = achievements;
  const rankSpan = rank.nextXp - rank.startXp;
  const rankProgress =
    rankSpan > 0 ? Math.min(1, (rank.xp - rank.startXp) / rankSpan) : 1;

  const shareBadge = useCallback((badge: BadgeView) => {
    Share.share({ message: `I earned the ${badge.title} badge on Orbit.` });
  }, []);

  const shareProgress = useCallback(() => {
    Share.share({
      message: `I'm a ${rank.title} (level ${rank.level}) on Orbit with ${achievements.earnedCount} of ${badges.length} badges lit.`,
    });
  }, [rank, achievements.earnedCount, badges.length]);

  return {
    loading: achievements.loading,
    error: achievements.error,
    retry: achievements.refresh,
    rank,
    rankProgress,
    stats: [
      { label: "Sightings", value: String(stats.sightings) },
      { label: "ISS", value: String(stats.issSightings) },
      { label: "Posts", value: String(stats.posts) },
    ],
    badges,
    earnedCount: achievements.earnedCount,
    almostThere,
    selected: badges.find((badge) => badge.id === selectedId) ?? null,
    openBadge: setSelectedId,
    closeBadge: () => setSelectedId(null),
    shareBadge,
    shareProgress,
  };
}
