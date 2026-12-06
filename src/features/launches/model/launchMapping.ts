import { isRecord } from "@/core/validation/guards";

import type { Launch, LaunchPrecision } from "./Launch";

const HOUR_MS = 3_600_000;
const DAY_MS = 24 * HOUR_MS;
const PRECISIONS: readonly LaunchPrecision[] = ["exact", "hour", "day", "rough"];

// Launch Library ids: 0 second, 1 minute, 2 hour, 3 morning, 4 afternoon,
// 5 day, 6 and up: week, month, quarter, half, year, fiscal year, decade.
function toPrecision(id: number | undefined): LaunchPrecision {
  if (id === undefined || id <= 1) return "exact";
  if (id === 2) return "hour";
  return id <= 5 ? "day" : "rough";
}

type ApiLaunch = {
  id: string;
  name: string;
  net: string;
  window_start: string;
  window_end: string;
  net_precision?: { id?: number; abbrev?: string } | null;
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
    precision: toPrecision(item.net_precision?.id),
    precisionCode: item.net_precision?.abbrev ?? "MIN",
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
        typeof item.net === "string" &&
        typeof item.precisionCode === "string" &&
        PRECISIONS.includes(item.precision as LaunchPrecision),
    );
  return valid ? (raw as Launch[]) : null;
}

/**
 * Soonest first. A launch with a known time stays for an hour after it; one with
 * only a date or period stays for a day, as its `net` is a placeholder.
 */
export function upcomingLaunches(launches: readonly Launch[], now: number): Launch[] {
  const keptFor = ({ precision }: Launch) =>
    precision === "exact" || precision === "hour" ? HOUR_MS : DAY_MS;
  return launches
    .filter((launch) => Date.parse(launch.net) > now - keptFor(launch))
    .sort((a, b) => Date.parse(a.net) - Date.parse(b.net));
}
