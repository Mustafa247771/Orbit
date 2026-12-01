import { getKnownCoordinates } from "@/core/location/location";
import {
  cancelByPrefix,
  enqueueNotificationUpdate,
  notificationsAllowed,
} from "@/core/notifications/NotificationService";
import { getElements } from "@/core/satellites/CatalogueRepository";
import { readTracking } from "@/core/satellites/TrackingRepository";
import { fromSatelliteElements } from "@/core/orbit/propagate";
import type {
  AccountProfile,
  AccountSettings,
} from "@/features/profile/model/Profile";
import {
  PASS_REMINDER_PREFIX,
  syncPassReminders,
  type PassSource,
} from "./PassNotifications";
import { predictPasses } from "./PassPredictionService";
import { getCloudForecast } from "./WeatherService";
import { reminderLocation } from "./passLocation";

const ISS = 25544;
const MAX_TRACKED = 10;

export type PassReminderProfile = Pick<AccountProfile, "locations"> & {
  uid: string;
  settings: Pick<
    AccountSettings,
    "leadMinutes" | "minElevation" | "maxCloud" | "observationMode"
  >;
};

/** ISS always; the user's tracked satellites too in Telescope mode. */
async function satelliteIds(profile: PassReminderProfile): Promise<number[]> {
  if (profile.settings.observationMode !== "telescope") return [ISS];
  const { preferences } = await readTracking(profile.uid);
  const tracked = preferences.trackedIds.filter((id) => id !== ISS);
  return [ISS, ...tracked.slice(0, MAX_TRACKED)];
}

export async function syncProfilePassReminders(
  profile: PassReminderProfile,
  isCurrent: () => boolean,
): Promise<void> {
  const allowed = await notificationsAllowed();
  if (!isCurrent()) return;
  // Never prompts: without granted access the saved place is used.
  const location = allowed
    ? reminderLocation(profile, await getKnownCoordinates())
    : null;
  if (!allowed || !location) {
    await enqueueNotificationUpdate(() =>
      isCurrent() ? cancelByPrefix(PASS_REMINDER_PREFIX) : Promise.resolve(),
    );
    return;
  }
  const [ids, weather] = await Promise.all([
    satelliteIds(profile),
    getCloudForecast(location),
  ]);
  // Missing weather cannot disprove a previously scheduled visible pass.
  if (!isCurrent() || !weather) return;
  const options = {
    minElevation: profile.settings.minElevation,
    maxCloud: profile.settings.maxCloud,
  };
  const results = await Promise.allSettled(ids.map((id) => getElements(id)));
  if (!isCurrent()) return;
  // Offline ISS data keeps the old reminders; one unavailable tracked satellite is skipped.
  if (results[0].status === "rejected") throw results[0].reason;
  const sources = results.flatMap((result, index): PassSource[] => {
    if (result.status === "rejected") return [];
    const satellite = fromSatelliteElements(result.value.elements);
    return [
      {
        satelliteId: ids[index],
        name: ids[index] === ISS ? "ISS" : satellite.name,
        passes: predictPasses(satellite, location, weather, options),
      },
    ];
  });
  await syncPassReminders(profile.settings.leadMinutes, sources);
}
