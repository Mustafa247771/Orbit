import "./helpers/register-source-aliases.mjs";
import assert from "node:assert/strict";
import test from "node:test";
import { elements } from "./fixtures/satellite-elements.mjs";
const {
  cameraAxes,
  smoothAxes,
  lookDirection,
  pointAt,
  screenPosition,
  guidanceFor,
} = await import("../src/features/sky-finder/model/pointing.ts");
const { ISS_ID, candidateIds, nearestAbove, nextRise } =
  await import("../src/features/sky-finder/model/targets.ts");
const { fromSatelliteElements } =
  await import("../src/core/orbit/propagate.ts");
const { lookAngles } = await import("../src/core/orbit/observer.ts");

const PI = Math.PI;
const near = (actual, expected, eps = 1e-9) =>
  assert.ok(
    Math.abs(actual - expected) < eps,
    `expected ${expected}, got ${actual}`,
  );
const nearVector = (v, [east, north, up]) => {
  near(v.east, east);
  near(v.north, north);
  near(v.up, up);
};
const dot = (a, b) => a.east * b.east + a.north * b.north + a.up * b.up;
const nearDirection = (d, [x, y, z]) => {
  near(d.x, x);
  near(d.y, y);
  near(d.z, z);
};
const COS30 = Math.cos(PI / 6);
const COS20 = Math.cos(PI / 9);
const SIN20 = Math.sin(PI / 9);
const assertOrthonormal = ({ right, top, forward }) => {
  for (const v of [right, top, forward]) near(dot(v, v), 1);
  near(dot(right, top), 0);
  near(dot(right, forward), 0);
  near(dot(top, forward), 0);
  // right = forward x top keeps the frame from being mirrored.
  near(right.east, forward.north * top.up - forward.up * top.north);
  near(right.north, forward.up * top.east - forward.east * top.up);
  near(right.up, forward.east * top.north - forward.north * top.east);
};
const axesAt = (alpha, beta, gamma, offset) =>
  cameraAxes({ alpha, beta, gamma }, offset);
const upright = axesAt(0, PI / 2, 0);

test("an upright phone looks at the horizon in the direction alpha gives", () => {
  nearVector(upright.right, [1, 0, 0]);
  nearVector(upright.top, [0, 0, 1]);
  nearVector(upright.forward, [0, 1, 0]);
  nearVector(axesAt(PI / 2, PI / 2, 0).forward, [-1, 0, 0]);
  nearVector(axesAt(0, PI / 2, 0, PI / 2).forward, [-1, 0, 0]);
  nearVector(axesAt(0, 0, 0).forward, [0, 0, -1]);
});

test("aiming above and below the horizon gives opposite elevations", () => {
  near(lookDirection(axesAt(0, (3 * PI) / 4, 0), 0).elevation, 45);
  near(lookDirection(axesAt(0, PI / 4, 0), 0).elevation, -45);
  near(lookDirection(axesAt(0, PI / 4, PI), 0).elevation, 45);
});

test("non-finite rotations give no axes", () => {
  assert.equal(axesAt(NaN, 0, 0), null);
  assert.equal(axesAt(0, Infinity, 0), null);
  assert.equal(axesAt(0, 0, undefined), null);
  assert.equal(axesAt(0, 0, 0, NaN), null);
});

test("axes stay orthonormal for random rotations, raw and smoothed", () => {
  let seed = 12345;
  const angle = () => {
    seed = (seed * 48271) % 2147483647;
    return (seed / 2147483647) * 2 * PI - PI;
  };
  let smoothed = null;
  for (let i = 0; i < 500; i++) {
    const next = axesAt(angle(), angle(), angle());
    assertOrthonormal(next);
    smoothed = smoothAxes(smoothed, next);
    assertOrthonormal(smoothed);
  }
});

test("smoothing eases part of the way and handles reversed axes", () => {
  assert.equal(smoothAxes(null, upright), upright);
  const turned = axesAt(PI / 2, PI / 2, 0);
  const eased = smoothAxes(upright, turned);
  near(lookDirection(eased, 0).azimuth, 360 - Math.atan2(0.3, 0.7) * (180 / PI));
  near(lookDirection(smoothAxes(upright, turned, 1), 0).azimuth, 270);
  const behind = axesAt(PI, PI / 2, 0);
  assert.equal(smoothAxes(upright, behind), behind);
  assert.equal(smoothAxes(upright, behind, 0.5), behind);
  // Rolled upside down: forward is unchanged while right and top reverse.
  const rolled = {
    right: { east: -1, north: 0, up: 0 },
    top: { east: 0, north: 0, up: -1 },
    forward: upright.forward,
  };
  assert.equal(smoothAxes(upright, rolled), rolled);
});

test("declination turns magnetic azimuth into true azimuth", () => {
  near(lookDirection(upright, 5).azimuth, 5);
  near(lookDirection(upright, -5).azimuth, 355);
  const pointing = pointAt(upright, 5, { azimuth: 5, elevation: 0 });
  near(pointing.separation, 0, 1e-5);
  near(pointing.turn, 0);
  near(pointing.offset.x, 0);
  near(pointing.offset.y, 0);
});

test("turn and tilt are positive to the right and upward", () => {
  const right = pointAt(upright, 0, { azimuth: 30, elevation: 0 });
  near(right.turn, 30);
  near(right.tilt, 0);
  near(right.separation, 30);
  nearDirection(right.direction, [0.5, 0, COS30]);
  assert.equal(right.aligned, false);
  assert.ok(right.offset.x > 0);

  const left = pointAt(upright, 0, { azimuth: 330, elevation: 0 });
  near(left.turn, -30);
  nearDirection(left.direction, [-0.5, 0, COS30]);

  const above = pointAt(upright, 0, { azimuth: 0, elevation: 20 });
  near(above.tilt, 20);
  nearDirection(above.direction, [0, SIN20, COS20]);
  assert.ok(above.offset.y > 0);

  const below = pointAt(upright, 0, { azimuth: 0, elevation: -20 });
  near(below.tilt, -20);
  nearDirection(below.direction, [0, -SIN20, COS20]);
});

test("the direction is dead ahead for a target the camera looks at", () => {
  const { direction } = pointAt(upright, 0, { azimuth: 0, elevation: 0 });
  nearDirection(direction, [0, 0, 1]);
});

test("the direction is a unit vector that agrees with the screen offset", () => {
  let seed = 4321;
  const random = () => {
    seed = (seed * 48271) % 2147483647;
    return seed / 2147483647;
  };
  let inFront = 0;
  let behind = 0;
  for (let i = 0; i < 500; i++) {
    const axes = axesAt(random() * 2 * PI, random() * 2 * PI, random() * PI);
    const { direction, offset } = pointAt(axes, random() * 20 - 10, {
      azimuth: random() * 360,
      elevation: random() * 180 - 90,
    });
    near(Math.hypot(direction.x, direction.y, direction.z), 1);
    if (direction.z > 0) {
      near(direction.x / direction.z, offset.x);
      near(direction.y / direction.z, offset.y);
      inFront++;
    } else {
      assert.equal(offset, null);
      behind++;
    }
  }
  assert.ok(inFront > 100 && behind > 100, "both sides must be exercised");
});

test("a target behind the camera has no offset and points back", () => {
  const pointing = pointAt(upright, 0, { azimuth: 180, elevation: 0 });
  near(pointing.separation, 180, 1e-5);
  near(Math.abs(pointing.turn), 180);
  nearDirection(pointing.direction, [0, 0, -1]);
  assert.equal(pointing.offset, null);
  assert.equal(pointing.aligned, false);
});

test("alignment tolerates small errors and swinging azimuth near the zenith", () => {
  assert.equal(
    pointAt(upright, 0, { azimuth: 5, elevation: 7 }).aligned,
    true,
  );
  assert.equal(
    pointAt(upright, 0, { azimuth: 12, elevation: 0 }).aligned,
    false,
  );
  const nearlyUp = axesAt(0, PI - (2 * PI) / 180, 0);
  near(lookDirection(nearlyUp, 0).elevation, 88);
  const pointing = pointAt(nearlyUp, 0, { azimuth: 180, elevation: 88 });
  assert.ok(Math.abs(pointing.turn) > 6);
  near(pointing.separation, 4);
  assert.equal(pointing.aligned, true);
});

test("screenPosition projects through a pinhole camera", () => {
  const size = { width: 400, height: 800 };
  assert.deepEqual(screenPosition({ x: 0, y: 0 }, size), { x: 200, y: 400 });
  const upRight = screenPosition({ x: 0.1, y: 0.1 }, size);
  const focal = 400 / Math.tan(PI / 6);
  near(upRight.x, 200 + 0.1 * focal);
  near(upRight.y, 400 - 0.1 * focal);
  near(screenPosition({ x: 0, y: 0.5 }, size, 90).y, 200);
  assert.equal(screenPosition(null, size), null);
  assert.equal(screenPosition({ x: 1, y: 0 }, size), null);
  assert.equal(screenPosition({ x: 0, y: -1 }, size), null);
});

test("guidance names the turn and tilt still needed", () => {
  const text = (turn, tilt, aligned = false) =>
    guidanceFor({ turn, tilt, aligned });
  assert.equal(text(40, 40, true), "Target aligned — look toward the sky");
  assert.ok(text(0, 0, true).includes("—"));
  assert.equal(text(20, 20), "Turn slowly right and tilt upward");
  assert.equal(text(-20, -20), "Turn slowly left and tilt downward");
  assert.equal(text(2, 20), "Hold this direction and tilt upward");
  assert.equal(text(20, 3), "Turn slowly right and hold tilt");
});

test("candidates are unique with the ISS first, then tracked, then bright", () => {
  assert.equal(ISS_ID, 25544);
  assert.deepEqual(
    candidateIds([5, 25544, 7], [7, 9, 5]),
    [25544, 5, 7, 9],
  );
  assert.deepEqual(candidateIds([], []), [25544]);
});

const location = { latitude: 30.04, longitude: 31.24 };
const satellite = fromSatelliteElements(elements);
const twin = fromSatelliteElements({ ...elements, NORAD_CAT_ID: 2 });
const trailing = fromSatelliteElements({
  ...elements,
  NORAD_CAT_ID: 3,
  MEAN_ANOMALY: elements.MEAN_ANOMALY - 4,
});
const start = Date.parse("2024-05-01T12:00:00Z");
const elevationAt = (time) => lookAngles(satellite, location, time).elevation;

const minutes = Array.from(
  { length: 24 * 60 * 2 },
  (_, index) => new Date(start + index * 30_000),
);

test("nearestAbove picks the closest satellite and holds the current one", () => {
  const up = minutes.find((time) => elevationAt(time) > 10);
  const down = minutes.find((time) => elevationAt(time) <= 0);
  const pair = [
    { id: 1, satellite },
    { id: 2, satellite: twin },
  ];
  assert.equal(nearestAbove(pair, location, up, null), 1);
  assert.equal(nearestAbove(pair, location, up, 2), 2);
  assert.equal(nearestAbove(pair, location, up, 99), 1);
  assert.equal(nearestAbove(pair, location, down, 1), null);
  assert.equal(nearestAbove([], location, up, null), null);

  const candidates = [
    { id: 1, satellite },
    { id: 3, satellite: trailing },
  ];
  let held = false;
  let switched = false;
  for (const time of minutes) {
    const a = lookAngles(satellite, location, time);
    const b = lookAngles(trailing, location, time);
    if (a.elevation <= 0 || b.elevation <= 0) continue;
    const [best, other] =
      a.rangeKm <= b.rangeKm
        ? [
            { id: 1, rangeKm: a.rangeKm },
            { id: 3, rangeKm: b.rangeKm },
          ]
        : [
            { id: 3, rangeKm: b.rangeKm },
            { id: 1, rangeKm: a.rangeKm },
          ];
    const keeps = other.rangeKm <= best.rangeKm * 1.15;
    assert.equal(nearestAbove(candidates, location, time, null), best.id);
    assert.equal(
      nearestAbove(candidates, location, time, other.id),
      keeps ? other.id : best.id,
    );
    held ||= keeps;
    switched ||= !keeps;
  }
  assert.ok(held && switched, "both hysteresis branches must be exercised");
});

test("nextRise finds the first sample above the horizon", () => {
  const from = minutes.find((time) => elevationAt(time) <= 0);
  const rise = nextRise(satellite, location, from);
  assert.ok(rise > from);
  assert.ok(elevationAt(rise) > 0);
  assert.ok(elevationAt(new Date(rise.getTime() - 30_000)) <= 0);
  assert.equal((rise - from) % 30_000, 0);
  // Already above the horizon counts immediately.
  assert.deepEqual(nextRise(satellite, location, rise), rise);
  assert.equal(
    nextRise(satellite, location, from, (rise - from - 30_000) / 3_600_000),
    null,
  );
  // A 51.6 degree orbit never rises at the pole.
  assert.equal(
    nextRise(satellite, { latitude: 90, longitude: 0 }, from),
    null,
  );
});
