import { readTracking } from "@/core/satellites/TrackingRepository";
import { readAccountDoc } from "@/core/storage/cloudDoc";
import { parseFavorites } from "@/features/apod/model/apodFavorites";
import { countPostsByAuthor } from "@/features/community/model/FirestoreCommunityRepository";
import { listSightings } from "@/features/sightings/model/LocalSightingRepository";
import type { AchievementStats } from "./Achievement";
import { sightingStats } from "./badges";

// The journal is stored per phone, so another phone must not lower the saved counts.
function keepHighest(
  previous: AchievementStats,
  local: ReturnType<typeof sightingStats>,
): ReturnType<typeof sightingStats> {
  return {
    sightings: Math.max(previous.sightings, local.sightings),
    issSightings: Math.max(previous.issSightings, local.issSightings),
    nightSightings: Math.max(previous.nightSightings, local.nightSightings),
  };
}

/**
 * Reads every counted source. A source that fails (offline) keeps its fields
 * from `previous`, and `complete` is false.
 */
export async function loadAchievementStats(
  uid: string,
  previous: AchievementStats,
): Promise<{ stats: AchievementStats; complete: boolean }> {
  const [sightings, favorites, tracking, posts] = await Promise.allSettled([
    listSightings(uid),
    readAccountDoc(uid, "apodFavorites", parseFavorites),
    readTracking(uid),
    countPostsByAuthor(uid),
  ]);

  // An uninitialized read is only defaults, not proof of zero.
  const favoritesList =
    favorites.status === "fulfilled" && favorites.value.initialized ? favorites.value.value : null;
  const trackedIds =
    tracking.status === "fulfilled" && tracking.value.initialized
      ? tracking.value.preferences.trackedIds
      : null;

  const stats: AchievementStats = {
    ...previous,
    ...(sightings.status === "fulfilled" ? keepHighest(previous, sightingStats(sightings.value)) : {}),
    ...(favoritesList ? { apodFavorites: favoritesList.length } : {}),
    ...(trackedIds ? { trackedSatellites: trackedIds.length } : {}),
    ...(posts.status === "fulfilled" ? { posts: posts.value } : {}),
  };

  return {
    stats,
    complete:
      sightings.status === "fulfilled" &&
      favoritesList !== null &&
      trackedIds !== null &&
      posts.status === "fulfilled",
  };
}
