import { useFocusEffect } from "expo-router";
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
  details: { label: string; value: string }[];
};
export type RankView = { level: string; title: string; xpLabel: string; hint: string };

const grouped = (value: number) => value.toLocaleString("en-US");

function toView(badge: Badge): BadgeView {
  const percent = Math.min(1, badge.progress / badge.goal);
  const details = [
    { label: "Progress", value: `${badge.progress} / ${badge.goal}` },
    { label: "Reward", value: `+${badge.xp} XP` },
    { label: "Tier", value: badge.tier === "gold" ? "Gold" : "Silver" },
  ];
  if (badge.earnedAt) {
    const date = formatDate(badge.earnedAt);
    return {
      ...badge,
      state: "earned",
      percent,
      stateLabel: `Unlocked · ${date}`,
      details,
    };
  }
  if (badge.progress > 0) {
    return {
      ...badge,
      state: "progress",
      percent,
      stateLabel: `In progress · ${badge.progress} of ${badge.goal}`,
      details,
    };
  }
  return { ...badge, state: "locked", percent, stateLabel: "Locked", details };
}

export function useAchievementsViewModel() {
  const achievements = useAchievements();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  // Opening the screen shows current numbers instead of waiting out the throttle.
  const { refresh } = achievements;
  useFocusEffect(
    useCallback(() => {
      refresh();
    }, [refresh]),
  );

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
  const rankView: RankView = {
    level: String(rank.level),
    title: rank.title,
    xpLabel: rank.nextTitle
      ? `${grouped(rank.xp)} / ${grouped(rank.nextXp)} XP`
      : `${grouped(rank.xp)} XP`,
    hint: rank.nextTitle
      ? `${grouped(rank.nextXp - rank.xp)} XP to ${rank.nextTitle}`
      : "You reached the highest rank.",
  };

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
    warning: achievements.warning,
    rank: rankView,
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
