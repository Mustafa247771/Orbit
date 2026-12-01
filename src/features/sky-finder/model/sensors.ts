import { angularDelta, normalizeDegrees } from "@/core/orbit/angles";

const HEADING_SMOOTHING = 0.24;
const TILT_SMOOTHING = 0.22;

export type Heading = {
  degrees: number | null;
  reference: "true" | "magnetic" | "unavailable";
  calibrated: boolean;
};

export function readHeading(reading: {
  trueHeading: number;
  magHeading: number;
  accuracy: number;
}): Heading {
  const trueNorth =
    Number.isFinite(reading.trueHeading) && reading.trueHeading >= 0;
  const magnetic =
    Number.isFinite(reading.magHeading) && reading.magHeading >= 0;
  return {
    degrees: trueNorth
      ? normalizeDegrees(reading.trueHeading)
      : magnetic
        ? normalizeDegrees(reading.magHeading)
        : null,
    reference: trueNorth ? "true" : magnetic ? "magnetic" : "unavailable",
    calibrated: reading.accuracy >= 2,
  };
}

export const NO_HEADING: Heading = {
  degrees: null,
  reference: "unavailable",
  calibrated: false,
};

// Eases toward a new reading along the shortest turn, unless the reference changed.
export function smoothHeading(current: Heading, next: Heading): Heading {
  if (
    next.degrees === null ||
    current.degrees === null ||
    current.reference !== next.reference
  )
    return next;
  return {
    ...next,
    degrees: normalizeDegrees(
      current.degrees +
        angularDelta(current.degrees, next.degrees) * HEADING_SMOOTHING,
    ),
  };
}

// An upright phone (beta 90 degrees) looks at the horizon; lying flat it looks straight up.
export function elevationFromBeta(beta: number): number {
  const pitch = Math.abs((beta * 180) / Math.PI);
  return Math.max(0, Math.min(90, 90 - pitch));
}

export function smoothElevation(current: number | null, beta: number): number {
  const tilt = elevationFromBeta(beta);
  return current === null
    ? tilt
    : current * (1 - TILT_SMOOTHING) + tilt * TILT_SMOOTHING;
}
