import {
  cardinalDirection,
  lookAngles,
  sunAltitude,
  type ObserverLocation,
} from "@/core/orbit/observer";
import { isSunlit, sunDirectionEci } from "@/core/orbit/sun";
import type { Vec3 } from "@/core/orbit/types";
import type { TrackedSatellite } from "@/core/orbit/propagate";
import { cloudsAt, type CloudForecast } from "./cloudForecast";

export type PredictedPass = {
  id: string;
  startAt: number;
  endAt: number;
  peakAt: number;
  peakElevation: number;
  direction: string;
  durationMinutes: number;
  cloudPercent: number | null;
  sunlit: boolean;
  opticallyVisible: boolean;
  reason: string;
  visibleFrom: number | null;
  visibleUntil: number | null;
};

/** Samples SGP4 positions every minute for seven days. Times are approximate. */
export function predictPasses(
  satellite: TrackedSatellite,
  location: ObserverLocation,
  forecast: CloudForecast | null,
  options: { now?: number; minElevation?: number; maxCloud?: number } = {},
): PredictedPass[] {
  const now = options.now ?? Date.now();
  const until = now + 7 * 24 * 3600000;
  const minElevation = Math.max(0, Math.min(90, options.minElevation ?? 10));
  const maxCloud = options.maxCloud ?? 30;
  const step = 60000;
  const results: PredictedPass[] = [];
  let current: {
    startAt: number;
    peakAt: number;
    peak: number;
    startAz: number;
    endAz: number;
    peakPosition: Vec3;
    visibleFrom: number | null;
    visibleUntil: number | null;
    visiblePeak: number;
    visibleCloud: number | null;
  } | null = null;

  for (let at = now; at <= until + step; at += step) {
    const bearing =
      at <= until ? lookAngles(satellite, location, new Date(at)) : null;
    if (bearing && bearing.elevation >= minElevation) {
      if (!current)
        current = {
          startAt: at,
          peakAt: at,
          peak: bearing.elevation,
          startAz: bearing.azimuth,
          endAz: bearing.azimuth,
          peakPosition: bearing.position,
          visibleFrom: null,
          visibleUntil: null,
          visiblePeak: -Infinity,
          visibleCloud: null,
        };
      current.endAz = bearing.azimuth;
      if (bearing.elevation > current.peak) {
        current.peak = bearing.elevation;
        current.peakAt = at;
        current.peakPosition = bearing.position;
      }
      const cloud = cloudsAt(forecast, at);
      if (
        cloud !== null &&
        cloud <= maxCloud &&
        sunAltitude(location, new Date(at)) <= -6 &&
        isSunlit(bearing.position, sunDirectionEci(new Date(at)), 6378.137)
      ) {
        current.visibleFrom ??= at;
        current.visibleUntil = at;
        if (bearing.elevation > current.visiblePeak) {
          current.visiblePeak = bearing.elevation;
          current.visibleCloud = cloud;
        }
      }
    } else if (current) {
      const visible = current.visibleFrom !== null;
      const sunlit = isSunlit(current.peakPosition, sunDirectionEci(new Date(current.peakAt)), 6378.137);
      const cloud = cloudsAt(forecast, current.peakAt);
      const dark = sunAltitude(location, new Date(current.peakAt)) <= -6;
      const reason =
        [
          !dark ? "Sky too bright" : null,
          !sunlit ? "Satellite in Earth's shadow" : null,
          cloud === null
            ? "Cloud forecast unavailable"
            : cloud > maxCloud
              ? "Too cloudy"
              : null,
        ]
          .filter(Boolean)
          .join(" · ");
      results.push({
        id: `${satellite.id}-${current.startAt}`,
        startAt: current.startAt,
        endAt: at,
        peakAt: current.peakAt,
        peakElevation: current.peak,
        direction: `${cardinalDirection(current.startAz)} → ${cardinalDirection(current.endAz)}`,
        durationMinutes: Math.max(1, Math.round((at - current.startAt) / step)),
        cloudPercent: visible ? current.visibleCloud : cloud,
        sunlit: visible || sunlit,
        opticallyVisible: visible,
        reason: visible ? "Predicted viewing conditions are favorable" : reason,
        visibleFrom: current.visibleFrom,
        visibleUntil: current.visibleUntil,
      });
      current = null;
    }
  }
  return results;
}
