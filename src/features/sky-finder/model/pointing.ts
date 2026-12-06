import { angularDelta, normalizeDegrees } from "@/core/orbit/angles";

const DEG = Math.PI / 180;
const RAD = 180 / Math.PI;

export type Vector = { east: number; north: number; up: number };
// Screen right, screen top and the back camera, in the MAGNETIC east/north/up frame.
export type Axes = { right: Vector; top: Vector; forward: Vector };
export type Rotation = { alpha: number; beta: number; gamma: number };
// Unit vector in camera space: x screen right, y screen top, z out of the back camera.
export type Direction = { x: number; y: number; z: number };
export type TargetPointing = {
  separation: number;
  turn: number;
  tilt: number;
  aligned: boolean;
  direction: Direction;
  offset: { x: number; y: number } | null;
};

const dot = (a: Vector, b: Vector) =>
  a.east * b.east + a.north * b.north + a.up * b.up;

const add = (a: Vector, b: Vector, scale: number): Vector => ({
  east: a.east + b.east * scale,
  north: a.north + b.north * scale,
  up: a.up + b.up * scale,
});

const unit = (v: Vector): Vector | null => {
  const length = Math.sqrt(dot(v, v));
  return length < 1e-6
    ? null
    : { east: v.east / length, north: v.north / length, up: v.up / length };
};

const cross = (a: Vector, b: Vector): Vector => ({
  east: a.north * b.up - a.up * b.north,
  north: a.up * b.east - a.east * b.up,
  up: a.east * b.north - a.north * b.east,
});

const clampUnit = (value: number) => Math.max(-1, Math.min(1, value));

// Columns of the W3C Rz(alpha) Rx(beta) Ry(gamma) matrix; the back camera is device -z.
export function cameraAxes(rotation: Rotation, alphaOffset = 0): Axes | null {
  const { alpha, beta, gamma } = rotation;
  if (![alpha, beta, gamma, alphaOffset].every(Number.isFinite)) return null;
  const ca = Math.cos(alpha + alphaOffset);
  const sa = Math.sin(alpha + alphaOffset);
  const cb = Math.cos(beta);
  const sb = Math.sin(beta);
  const cg = Math.cos(gamma);
  const sg = Math.sin(gamma);
  return {
    right: {
      east: ca * cg - sa * sb * sg,
      north: sa * cg + ca * sb * sg,
      up: -cb * sg,
    },
    top: { east: -sa * cb, north: ca * cb, up: sb },
    forward: {
      east: -(ca * sg + sa * sb * cg),
      north: -(sa * sg - ca * sb * cg),
      up: -cb * cg,
    },
  };
}

export function smoothAxes(
  current: Axes | null,
  next: Axes,
  factor = 0.3,
): Axes {
  if (!current) return next;
  // A reversed axis has no shortest path, and easing it would never leave the old value.
  const reversed = (["right", "top", "forward"] as const).some(
    (key) => dot(current[key], next[key]) < -0.999,
  );
  if (reversed) return next;
  const ease = (from: Vector, to: Vector) =>
    add(from, add(to, from, -1), factor);
  const forward = unit(ease(current.forward, next.forward));
  if (!forward) return next;
  const easedTop = ease(current.top, next.top);
  const top = unit(add(easedTop, forward, -dot(easedTop, forward)));
  if (!top) return next;
  return { right: cross(forward, top), top, forward };
}

// declination = true heading - magnetic heading.
export function lookDirection(
  axes: Axes,
  declination: number,
): { azimuth: number; elevation: number } {
  const { east, north, up } = axes.forward;
  return {
    azimuth: normalizeDegrees(Math.atan2(east, north) * RAD + declination),
    elevation: Math.asin(clampUnit(up)) * RAD,
  };
}

export function pointAt(
  axes: Axes,
  declination: number,
  target: { azimuth: number; elevation: number },
): TargetPointing {
  // The target azimuth is true north; the axes are magnetic.
  const azimuth = (target.azimuth - declination) * DEG;
  const elevation = target.elevation * DEG;
  const direction: Vector = {
    east: Math.cos(elevation) * Math.sin(azimuth),
    north: Math.cos(elevation) * Math.cos(azimuth),
    up: Math.sin(elevation),
  };
  const x = dot(direction, axes.right);
  const y = dot(direction, axes.top);
  const z = dot(direction, axes.forward);
  const camera = lookDirection(axes, declination);
  const separation = Math.acos(clampUnit(z)) * RAD;
  const turn = angularDelta(camera.azimuth, normalizeDegrees(target.azimuth));
  const tilt = target.elevation - camera.elevation;
  return {
    separation,
    turn,
    tilt,
    // Near the zenith azimuth swings wildly, so a small separation is enough.
    aligned: separation < 8 || (Math.abs(turn) < 6 && Math.abs(tilt) < 8),
    direction: { x, y, z },
    offset: z > 0 ? { x: x / z, y: y / z } : null,
  };
}

// Pinhole projection; the camera's field of view is only approximated.
export function screenPosition(
  offset: { x: number; y: number } | null,
  size: { width: number; height: number },
  verticalFov = 60,
): { x: number; y: number } | null {
  if (!offset) return null;
  const focal = size.height / 2 / Math.tan((verticalFov * DEG) / 2);
  const x = size.width / 2 + offset.x * focal;
  const y = size.height / 2 - offset.y * focal;
  return x >= 0 && x <= size.width && y >= 0 && y <= size.height
    ? { x, y }
    : null;
}

export function guidanceFor(pointing: TargetPointing): string {
  const { aligned, turn, tilt } = pointing;
  if (aligned) return "Target aligned — look toward the sky";
  const turnText =
    Math.abs(turn) < 6
      ? "Hold this direction"
      : turn > 0
        ? "Turn slowly right"
        : "Turn slowly left";
  const tiltText =
    Math.abs(tilt) < 8
      ? "hold tilt"
      : tilt > 0
        ? "tilt upward"
        : "tilt downward";
  return `${turnText} and ${tiltText}`;
}
