import { isRecord } from "@/core/validation/guards";
import type { AchievementStats, EarnedBadges } from "./Achievement.ts";
import { BADGES, EMPTY_STATS } from "./badges.ts";

export type AchievementsDoc = { earned: EarnedBadges; stats: AchievementStats };

function parseEarned(raw: unknown): EarnedBadges {
  if (!isRecord(raw)) return {};
  const earned: EarnedBadges = {};

  for (const { id } of BADGES) {
    const value = raw[id];
    if (typeof value === "string" && !Number.isNaN(Date.parse(value))) {
      earned[id] = value;
    }
  }
  return earned;
}

function parseStats(raw: unknown): AchievementStats {
  const source = isRecord(raw) ? raw : {};
  const stats = { ...EMPTY_STATS };

  for (const key of Object.keys(stats) as (keyof AchievementStats)[]) {
    const value = source[key];
    if (typeof value === "number" && Number.isSafeInteger(value) && value >= 0) {
      stats[key] = value;
    }
  }
  return stats;
}

/** Total: anything unreadable becomes "nothing earned yet". */
export function parseAchievements(raw: unknown): AchievementsDoc {
  const source = isRecord(raw) ? raw : {};

  return { earned: parseEarned(source.earned), stats: parseStats(source.stats) };
}
