import "./helpers/register-source-aliases.mjs";
import assert from "node:assert/strict";
import test from "node:test";
const { readHeading, smoothHeading, elevationFromBeta, smoothElevation } =
  await import("../src/features/sky-finder/model/sensors.ts");
const { normalizeDegrees, angularDelta } =
  await import("../src/core/orbit/angles.ts");

test("heading calibration and true north remain separate requirements", () => {
  assert.deepEqual(
    readHeading({ trueHeading: 20, magHeading: 10, accuracy: 3 }),
    {
      degrees: 20,
      reference: "true",
      calibrated: true,
    },
  );
  assert.equal(
    readHeading({ trueHeading: 20, magHeading: 10, accuracy: 0 }).calibrated,
    false,
  );
  assert.deepEqual(
    readHeading({ trueHeading: -1, magHeading: 10, accuracy: 3 }),
    {
      degrees: 10,
      reference: "magnetic",
      calibrated: true,
    },
  );
  assert.deepEqual(
    readHeading({ trueHeading: NaN, magHeading: -1, accuracy: 0 }),
    {
      degrees: null,
      reference: "unavailable",
      calibrated: false,
    },
  );
});

test("heading smoothing crosses north by the shortest turn", () => {
  assert.equal(normalizeDegrees(-1), 359);
  assert.equal(angularDelta(359, 1), 2);
  assert.equal(angularDelta(1, 359), -2);
});

const heading = (degrees, reference = "true") => ({
  degrees,
  reference,
  calibrated: true,
});

test("smoothHeading eases across north and resets when the reference changes", () => {
  const eased = smoothHeading(heading(359), heading(1));
  assert.ok(Math.abs(eased.degrees - 359.48) < 1e-9);
  assert.deepEqual(
    smoothHeading(heading(10), heading(200, "magnetic")),
    heading(200, "magnetic"),
  );
  assert.equal(smoothHeading(heading(10), heading(null)).degrees, null);
  assert.equal(smoothHeading(heading(null), heading(90)).degrees, 90);
});

test("tilt maps an upright phone to the horizon and a flat phone to the sky", () => {
  assert.equal(elevationFromBeta(Math.PI / 2), 0);
  assert.equal(elevationFromBeta(0), 90);
  assert.equal(elevationFromBeta(-Math.PI / 4), 45);
  assert.equal(elevationFromBeta(Math.PI), 0);
  assert.equal(smoothElevation(null, 0), 90);
  assert.ok(Math.abs(smoothElevation(0, 0) - 19.8) < 1e-9);
});
