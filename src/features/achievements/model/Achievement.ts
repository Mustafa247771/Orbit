import type { IconName } from "@/components/ui/Icon";

export type BadgeTier = "gold" | "silver";

export type BadgeId =
  | "first-light"
  | "iss-spotter"
  | "apod-collector"
  | "shutterbug"
  | "night-owl"
  | "satellite-keeper";

export type AchievementStats = {
  sightings: number;
  issSightings: number;
  nightSightings: number;
  apodFavorites: number;
  posts: number;
  trackedSatellites: number;
};

export type BadgeDefinition = {
  id: BadgeId;
  title: string;
  description: string;
  icon: IconName;
  tier: BadgeTier;
  xp: number;
  goal: number;
  /** The stat that counts toward `goal`. */
  stat: keyof AchievementStats;
  /** Position on the constellation map, 0 to 1 across and down. */
  x: number;
  y: number;
  links: BadgeId[];
};

export type Badge = BadgeDefinition & {
  progress: number;
  earnedAt: string | null;
};

/** ISO time each badge was first earned. A badge stays earned when its stat drops. */
export type EarnedBadges = Partial<Record<BadgeId, string>>;

export type Rank = {
  title: string;
  level: number;
  /** Total XP of the earned badges. */
  xp: number;
  /** XP where this rank starts. */
  startXp: number;
  /** The next rank, or null at the top. */
  nextTitle: string | null;
  nextXp: number;
};
