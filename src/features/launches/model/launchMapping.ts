import { isRecord } from "@/core/validation/guards";

import type { Launch } from "./Launch";

const HOUR_MS = 3_600_000;

type ApiLaunch = {
  id: string;
  name: string;
  net: string;
  window_start: string;
  window_end: string;
  status?: { name?: string; abbrev?: string };
  image?: { image_url?: string; credit?: string | null } | null;
  launch_service_provider?: { name?: string } | null;
  rocket?: { configuration?: { full_name?: string; name?: string } } | null;
  mission?: { name?: string; type?: string; description?: string } | null;
  pad?: { name?: string; location?: { name?: string } } | null;
  webcast_live?: boolean;
};

export function mapLaunch(item: ApiLaunch): Launch {
  return {
    description:
      item.mission?.description ??
      "Mission details will be confirmed closer to launch.",
    id: item.id,
    imageCredit: item.image?.credit ?? null,
    imageUrl: item.image?.image_url ?? null,
    location: item.pad?.location?.name ?? "Location to be confirmed",
    mission:
      item.mission?.name ?? item.name.split("|").at(-1)?.trim() ?? item.name,
    missionType: item.mission?.type ?? "Orbital mission",
    name: item.name,
    net: item.net,
    pad: item.pad?.name ?? "Launch pad to be confirmed",
    provider:
      item.launch_service_provider?.name ?? "Launch provider to be confirmed",
    rocket:
      item.rocket?.configuration?.full_name ??
      item.rocket?.configuration?.name ??
      item.name.split("|")[0].trim(),
    status: item.status?.name ?? "To Be Confirmed",
    statusAbbreviation: item.status?.abbrev ?? "TBC",
    webcastLive: item.webcast_live ?? false,
    windowEnd: item.window_end,
    windowStart: item.window_start,
  };
}

/** Maps the API response; entries without an id, name or time are dropped. */
export function parseApiLaunches(raw: unknown): Launch[] {
  const results = isRecord(raw) && Array.isArray(raw.results) ? raw.results : [];
  return results
    .filter(
      (item): item is ApiLaunch =>
        isRecord(item) &&
        typeof item.id === "string" &&
        typeof item.name === "string" &&
        typeof item.net === "string",
    )
    .map(mapLaunch);
}

/** Reads the cached list; null when it is not a list of launches. */
export function parseCachedLaunches(raw: unknown): Launch[] | null {
  const valid =
    Array.isArray(raw) &&
    raw.every(
      (item) =>
        isRecord(item) &&
        typeof item.id === "string" &&
        typeof item.name === "string" &&
        typeof item.net === "string",
    );
  return valid ? (raw as Launch[]) : null;
}

/** Launches from the last hour on, soonest first. */
export function upcomingLaunches(launches: readonly Launch[], now: number): Launch[] {
  return launches
    .filter((launch) => Date.parse(launch.net) > now - HOUR_MS)
    .sort((a, b) => Date.parse(a.net) - Date.parse(b.net));
}
