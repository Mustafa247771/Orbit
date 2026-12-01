import "./helpers/register-source-aliases.mjs";
import assert from "node:assert/strict";
import test from "node:test";
import { elements } from "./fixtures/satellite-elements.mjs";
const { fromSatelliteElements, stateEci } =
  await import("../src/core/orbit/propagate.ts");
const { satelliteDetails } = await import("../src/core/orbit/details.ts");
const { lookAngles, satelliteBearing } =
  await import("../src/core/orbit/observer.ts");
const {
  sunDirectionEci,
  isSunlit,
  createSunDirectionSampler,
  equatorialToScene,
} = await import("../src/core/orbit/sun.ts");
const { eciAxesToScene, geodeticToScene } =
  await import("../src/core/orbit/frames.ts");
const { Body, GeoVector } = await import("astronomy-engine");
const time = new Date(elements.EPOCH);
const location = { latitude: 30.04, longitude: 31.24 };

test("OMM elements produce finite orbital states, details and bearings", () => {
  const satellite = fromSatelliteElements(elements);
  assert.equal(satellite.id, 25544);
  assert.equal(satellite.family, "iss");
  assert.ok(satellite.periodMinutes > 85 && satellite.periodMinutes < 100);
  const state = stateEci(satellite.satrec, time);
  assert.ok(
    state &&
      [
        ...Object.values(state.position),
        ...Object.values(state.velocity),
      ].every(Number.isFinite),
  );
  assert.ok(Number.isFinite(satelliteDetails(satellite, time).speedKmh));
  const cheap = lookAngles(satellite, location, time);
  const bearing = satelliteBearing(satellite, location, time);
  assert.ok(Number.isFinite(cheap.azimuth) && Number.isFinite(cheap.elevation));
  const { sunlit, ...angles } = bearing;
  assert.deepEqual(cheap, angles);
  assert.equal(typeof sunlit, "boolean");
});

test("propagation and details reject non-finite vectors", () => {
  for (const field of ["mo", "inclo", "nodeo", "argpo", "bstar"]) {
    const satellite = fromSatelliteElements(elements);
    satellite.satrec[field] = NaN;
    assert.equal(stateEci(satellite.satrec, time), null, field);
    assert.equal(satelliteDetails(satellite, time), null, field);
  }
  assert.equal(
    stateEci(fromSatelliteElements(elements).satrec, new Date(NaN)),
    null,
  );
});

test("solar direction uses the same axes as scene ephemerides", () => {
  const eci = sunDirectionEci(time);
  assert.ok(Math.abs(Math.hypot(eci.x, eci.y, eci.z) - 1) < 1e-12);
  const scene = equatorialToScene(GeoVector(Body.Sun, time, true), time);
  const length = Math.hypot(scene.x, scene.y, scene.z);
  const mapped = eciAxesToScene(eci);
  for (const axis of ["x", "y", "z"])
    assert.ok(Math.abs(mapped[axis] - scene[axis] / length) < 1e-12);
});

test("cylindrical shadow agrees in kilometres and scene Earth radii", () => {
  const sun = { x: 1, y: 0, z: 0 };
  assert.equal(isSunlit({ x: 7000, y: 0, z: 0 }, sun, 6378.137), true);
  assert.equal(isSunlit({ x: -7000, y: 0, z: 0 }, sun, 6378.137), false);
  assert.equal(isSunlit({ x: -7000, y: 7000, z: 0 }, sun, 6378.137), true);
  assert.equal(isSunlit({ x: -1.1, y: 0, z: 0 }, sun, 1), false);
  assert.equal(isSunlit({ x: -1.1, y: 1.1, z: 0 }, sun, 1), true);
});

test("solar sampler reuses a sample until its interval, including backward clock changes", () => {
  const sample = createSunDirectionSampler(60_000);
  const first = sample(time);
  assert.equal(sample(new Date(+time + 59_999)), first);
  const next = sample(new Date(+time + 60_000));
  assert.notEqual(next, first);
  assert.notEqual(sample(new Date(+time - 60_000)), next);
});

test("geodetic positions land on the scene sphere with north up and longitude 0 on +x", () => {
  const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} vs ${b}`);
  const origin = geodeticToScene({ latitude: 0, longitude: 0 });
  [origin.x, origin.y, origin.z].forEach((v, i) => close(v, [1, 0, 0][i]));
  const pole = geodeticToScene({ latitude: 90, longitude: 40 });
  close(pole.y, 1);
  const east = geodeticToScene({ latitude: 0, longitude: 90 });
  close(east.z, -1);
  const cairo = geodeticToScene({ latitude: 30.04, longitude: 31.24 }, 1.5);
  close(Math.hypot(cairo.x, cairo.y, cairo.z), 1.5);
});
