import "./helpers/register-source-aliases.mjs";
import assert from "node:assert/strict";
import test from "node:test";
const { readHeading, declinationFrom } =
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

test("angle helpers cross north by the shortest turn", () => {
  assert.equal(normalizeDegrees(-1), 359);
  assert.equal(angularDelta(359, 1), 2);
  assert.equal(angularDelta(1, 359), -2);
});

test("declination is the signed shortest true minus magnetic heading", () => {
  const from = (trueHeading, magHeading) =>
    declinationFrom({ trueHeading, magHeading });
  assert.equal(from(15, 10), 5);
  assert.equal(from(10, 15), -5);
  assert.equal(from(1, 359), 2);
  assert.equal(from(359, 1), -2);
  assert.equal(from(0, 0), 0);
  assert.equal(from(-1, 10), null);
  assert.equal(from(10, -1), null);
  assert.equal(from(NaN, 10), null);
  assert.equal(from(10, Infinity), null);
});
