import {
  Body,
  GeoVector,
  RotateVector,
  Rotation_EQJ_EQD,
  SiderealTime,
  type Vector,
} from "astronomy-engine";
import { gstime } from "satellite.js";
import { eciAxesToScene } from "./frames";
import type { Vec3 } from "./types";

/** J2000 -> equator of date -> app's GMST-based frame. */
function equatorialToEci(vector: Vector, date: Date): Vec3 {
  const v = RotateVector(Rotation_EQJ_EQD(date), vector);
  const angle = gstime(date) - (SiderealTime(date) * Math.PI) / 12;
  const c = Math.cos(angle);
  const s = Math.sin(angle);

  return {
    x: c * v.x - s * v.y,
    y: s * v.x + c * v.y,
    z: v.z,
  };
}

export function equatorialToScene(vector: Vector, date: Date): Vec3 {
  return eciAxesToScene(equatorialToEci(vector, date));
}

export function sunDirectionEci(date: Date): Vec3 {
  const v = equatorialToEci(GeoVector(Body.Sun, date, true), date);
  const length = Math.hypot(v.x, v.y, v.z);
  return { x: v.x / length, y: v.y / length, z: v.z / length };
}

/** Both vectors share axes; position and radius share units. Cylindrical shadow only. */
export function isSunlit(
  position: Vec3,
  sunDirection: Vec3,
  radius: number,
): boolean {
  const along =
    position.x * sunDirection.x +
    position.y * sunDirection.y +
    position.z * sunDirection.z;
  if (along >= 0) return true;
  const radialSq =
    position.x ** 2 + position.y ** 2 + position.z ** 2 - along ** 2;
  return radialSq > radius ** 2;
}

/** Samples an ECI unit vector; consumers convert axes only at the render boundary. */
export function createSunDirectionSampler(
  intervalMs: number,
): (date: Date) => Vec3 {
  let sampledAt = -Infinity;
  let direction: Vec3;
  return (date) => {
    if (!direction || Math.abs(date.getTime() - sampledAt) >= intervalMs) {
      direction = sunDirectionEci(date);
      sampledAt = date.getTime();
    }
    return direction;
  };
}
