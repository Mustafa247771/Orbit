import type { Vec3 } from "./types";

export const EARTH_RADIUS_KM = 6371;
export const EARTH_EQUATORIAL_RADIUS_KM = 6378.137;

export function eciAxesToScene({ x, y, z }: Vec3): Vec3 {
  return { x, y: z, z: -y };
}

export function eciToScene(positionKm: Vec3): Vec3 {
  const { x, y, z } = eciAxesToScene(positionKm);
  return {
    x: x / EARTH_RADIUS_KM,
    y: y / EARTH_RADIUS_KM,
    z: z / EARTH_RADIUS_KM,
  };
}

/**
 * A point on the Earth's surface in the scene frame at Earth rotation 0
 * (longitude 0 faces +x); put it inside the rotating Earth group.
 */
export function geodeticToScene(
  { latitude, longitude }: { latitude: number; longitude: number },
  radius = 1,
): Vec3 {
  const lat = (latitude * Math.PI) / 180;
  const lon = (longitude * Math.PI) / 180;
  const { x, y, z } = eciAxesToScene({
    x: Math.cos(lat) * Math.cos(lon),
    y: Math.cos(lat) * Math.sin(lon),
    z: Math.sin(lat),
  });
  return { x: x * radius, y: y * radius, z: z * radius };
}
