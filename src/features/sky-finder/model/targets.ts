import { lookAngles, type ObserverLocation } from "@/core/orbit/observer";
import type { TrackedSatellite } from "@/core/orbit/propagate";

export const ISS_ID = 25544;

const RANGE_HYSTERESIS = 1.15;
const RISE_STEP_MS = 30_000;

export function candidateIds(
  trackedIds: number[],
  brightIds: number[],
): number[] {
  return [...new Set([ISS_ID, ...trackedIds, ...brightIds])];
}

// The closest satellite above the horizon, staying on the current one until another is clearly closer.
export function nearestAbove(
  candidates: { id: number; satellite: TrackedSatellite }[],
  location: ObserverLocation,
  time: Date,
  currentId: number | null,
): number | null {
  const above = candidates.flatMap(({ id, satellite }) => {
    const look = lookAngles(satellite, location, time);
    return look && look.elevation > 0 ? [{ id, rangeKm: look.rangeKm }] : [];
  });
  if (above.length === 0) return null;
  const best = above.reduce((a, b) => (b.rangeKm < a.rangeKm ? b : a));
  const current = above.find((item) => item.id === currentId);
  return current && current.rangeKm <= best.rangeKm * RANGE_HYSTERESIS
    ? current.id
    : best.id;
}

export function nextRise(
  satellite: TrackedSatellite,
  location: ObserverLocation,
  from: Date,
  hours = 24,
): Date | null {
  const end = from.getTime() + hours * 3_600_000;
  for (let at = from.getTime(); at <= end; at += RISE_STEP_MS) {
    const time = new Date(at);
    const look = lookAngles(satellite, location, time);
    if (look && look.elevation > 0) return time;
  }
  return null;
}
