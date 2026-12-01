import { Body, Equator, Horizon, Observer } from "astronomy-engine";
import { ecfToLookAngles, eciToEcf, gstime } from "satellite.js";
import { normalizeDegrees } from "./angles";
import { EARTH_EQUATORIAL_RADIUS_KM } from "./frames";
import { stateEci, type TrackedSatellite } from "./propagate";
import { isSunlit, sunDirectionEci } from "./sun";
import type { Vec3 } from "./types";

const DEG = Math.PI / 180;
const RAD = 180 / Math.PI;

export type ObserverLocation = {
  latitude: number;
  longitude: number;
  altitude?: number;
};
export type LookAngles = {
  azimuth: number;
  elevation: number;
  rangeKm: number;
  position: Vec3;
};
export type SatelliteBearing = LookAngles & { sunlit: boolean };

export function sunAltitude(location: ObserverLocation, time: Date): number {
  const observer = new Observer(
    location.latitude,
    location.longitude,
    location.altitude ?? 0,
  );
  const equatorial = Equator(Body.Sun, time, observer, true, true);
  return Horizon(time, observer, equatorial.ra, equatorial.dec, "normal")
    .altitude;
}

export function lookAngles(
  satellite: TrackedSatellite,
  location: ObserverLocation,
  time: Date,
): LookAngles | null {
  const state = stateEci(satellite.satrec, time);
  if (!state) return null;
  const look = ecfToLookAngles(
    {
      latitude: location.latitude * DEG,
      longitude: location.longitude * DEG,
      height: (location.altitude ?? 0) / 1000,
    },
    eciToEcf(state.position, gstime(time)),
  );
  if (![look.azimuth, look.elevation, look.rangeSat].every(Number.isFinite))
    return null;
  return {
    azimuth: normalizeDegrees(look.azimuth * RAD),
    elevation: look.elevation * RAD,
    rangeKm: look.rangeSat,
    position: state.position,
  };
}

export function satelliteBearing(
  satellite: TrackedSatellite,
  location: ObserverLocation,
  time: Date,
): SatelliteBearing | null {
  const look = lookAngles(satellite, location, time);
  return look
    ? {
        ...look,
        sunlit: isSunlit(
          look.position,
          sunDirectionEci(time),
          EARTH_EQUATORIAL_RADIUS_KM,
        ),
      }
    : null;
}

export function cardinalDirection(angle: number): string {
  const names = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];
  return names[Math.round(normalizeDegrees(angle) / 45) % 8];
}
