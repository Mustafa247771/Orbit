import { angularDelta, normalizeDegrees } from "@/core/orbit/angles";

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

// True minus magnetic heading, when the compass reports both.
export function declinationFrom(reading: {
  trueHeading: number;
  magHeading: number;
}): number | null {
  const { trueHeading, magHeading } = reading;
  const valid = [trueHeading, magHeading].every(
    (value) => Number.isFinite(value) && value >= 0,
  );
  return valid ? angularDelta(magHeading, trueHeading) : null;
}
