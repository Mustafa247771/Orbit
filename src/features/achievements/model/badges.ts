import type {
  AchievementStats,
  Badge,
  BadgeDefinition,
  BadgeId,
  EarnedBadges,
  Rank,
} from "./Achievement.ts";

export const BADGES: readonly BadgeDefinition[] = [
  {
    id: "first-light",
    title: "First Light",
    description: "Log your first sighting in the journal.",
    icon: "eye",
    tier: "gold",
    xp: 100,
    goal: 1,
    stat: "sightings",
    x: 0.17,
    y: 0.25,
    links: ["night-owl", "shutterbug"],
  },
  {
    id: "night-owl",
    title: "Night Owl",
    description: "Log a sighting you observed between midnight and 4 AM.",
    icon: "moon",
    tier: "silver",
    xp: 100,
    goal: 1,
    stat: "nightSightings",
    x: 0.43,
    y: 0.08,
    links: ["iss-spotter"],
  },
  {
    id: "iss-spotter",
    title: "ISS Spotter",
    description: "Log 5 sightings of the International Space Station.",
    icon: "satellite",
    tier: "gold",
    xp: 200,
    goal: 5,
    stat: "issSightings",
    x: 0.67,
    y: 0.34,
    links: ["satellite-keeper", "apod-collector"],
  },
  {
    id: "satellite-keeper",
    title: "Satellite Keeper",
    description: "Track 5 satellites.",
    icon: "launch",
    tier: "silver",
    xp: 150,
    goal: 5,
    stat: "trackedSatellites",
    x: 0.86,
    y: 0.1,
    links: [],
  },
  {
    id: "shutterbug",
    title: "Shutterbug",
    description: "Post 10 sightings to the community.",
    icon: "camera",
    tier: "gold",
    xp: 250,
    goal: 10,
    stat: "posts",
    x: 0.32,
    y: 0.6,
    links: ["apod-collector"],
  },
  {
    id: "apod-collector",
    title: "Picture Collector",
    description: "Favourite 5 pictures from NASA's picture of the day.",
    icon: "star",
    tier: "silver",
    xp: 120,
    goal: 5,
    stat: "apodFavorites",
    x: 0.7,
    y: 0.82,
    links: [],
  },
];

export const RANKS = [
  { title: "Observer", xp: 0 },
  { title: "Stargazer", xp: 150 },
  { title: "Orbiter", xp: 400 },
  { title: "Navigator", xp: 650 },
  { title: "Voyager", xp: 920 },
] as const;

export const EMPTY_STATS: AchievementStats = {
  sightings: 0,
  issSightings: 0,
  nightSightings: 0,
  apodFavorites: 0,
  posts: 0,
  trackedSatellites: 0,
};

// The sighting object value for the ISS (its NORAD id).
const ISS_OBJECT_ID = "25544";
const NIGHT_END_HOUR = 4;

/** The sighting-based stats; hours are read in the device's local time. */
export function sightingStats(
  sightings: readonly { objectId: string; observedAt: string }[],
): Pick<AchievementStats, "sightings" | "issSightings" | "nightSightings"> {
  return {
    sightings: sightings.length,
    issSightings: sightings.filter((s) => s.objectId === ISS_OBJECT_ID).length,
    nightSightings: sightings.filter(
      (s) => new Date(s.observedAt).getHours() < NIGHT_END_HOUR,
    ).length,
  };
}

export function sameStats(a: AchievementStats, b: AchievementStats): boolean {
  return (Object.keys(EMPTY_STATS) as (keyof AchievementStats)[]).every(
    (key) => a[key] === b[key],
  );
}

export function evaluateBadges(
  stats: AchievementStats,
  earned: EarnedBadges,
  now: Date,
): { badges: Badge[]; earned: EarnedBadges; newlyEarned: BadgeId[] } {
  const nextEarned: EarnedBadges = { ...earned };
  const newlyEarned: BadgeId[] = [];

  const badges = BADGES.map((definition) => {
    if (stats[definition.stat] >= definition.goal && !nextEarned[definition.id]) {
      nextEarned[definition.id] = now.toISOString();
      newlyEarned.push(definition.id);
    }
    const earnedAt = nextEarned[definition.id] ?? null;
    const progress = earnedAt
      ? definition.goal
      : Math.min(definition.goal, Math.max(0, stats[definition.stat]));
    return { ...definition, progress, earnedAt };
  });

  return { badges, earned: nextEarned, newlyEarned };
}

export function totalXp(earned: EarnedBadges): number {
  return BADGES.reduce((sum, badge) => sum + (earned[badge.id] ? badge.xp : 0), 0);
}

/** The notification for badges earned together, or null when there are none. */
export function badgeAlert(
  ids: readonly BadgeId[],
): { id: string; title: string; body: string } | null {
  const earned = BADGES.filter((badge) => ids.includes(badge.id));
  if (earned.length === 0) return null;

  const id = `orbit:badge:${earned.map((badge) => badge.id).join("+")}`;
  if (earned.length === 1) {
    return { id, title: `Badge earned: ${earned[0].title}`, body: earned[0].description };
  }
  return {
    id,
    title: `${earned.length} new badges earned`,
    body: earned.map((badge) => badge.title).join(", "),
  };
}

export function rankFor(xp: number): Rank {
  const index = Math.max(0, RANKS.findLastIndex((rank) => xp >= rank.xp));
  const current = RANKS[index];
  const next = RANKS[index + 1];

  return {
    title: current.title,
    level: index + 1,
    xp,
    startXp: current.xp,
    nextTitle: next?.title ?? null,
    nextXp: next?.xp ?? current.xp,
  };
}
