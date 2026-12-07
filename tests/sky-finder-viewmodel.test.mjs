import assert from "node:assert/strict";
import test from "node:test";
import { flush, mountHook } from "./helpers/hook-host.mjs";
import { mockModule } from "./helpers/mock-modules.mjs";

const state = {};
globalThis.skyVmTest = state;
mockModule(
  "expo-router",
  `
import { useEffect } from "react";
export const useFocusEffect = fn => useEffect(fn, [fn]);
export const useLocalSearchParams = () => ({ id: globalThis.skyVmTest.id });
export const router = { setParams: ({ id }) => { globalThis.skyVmTest.id = id; } };`,
);
mockModule(
  "expo-camera",
  `export const useCameraPermissions = () => [
  { granted: false, canAskAgain: true },
  async () => { globalThis.skyVmTest.cameraAsks++; },
];`,
);
mockModule(
  "react-native",
  `export const useWindowDimensions = () => ({ width: 400, height: 800 });`,
);
mockModule(
  "./useDeviceOrientation",
  `export const useDeviceOrientation = () => globalThis.skyVmTest.sensors;`,
);
mockModule(
  "@/features/auth/viewmodels/AuthProvider",
  `export const useAuthSession = () => ({ user: { uid: "me" } });`,
);
mockModule(
  "@/core/preferences",
  `export const impactHaptic = strength => globalThis.skyVmTest.haptics.push(strength);
export const successHaptic = () => globalThis.skyVmTest.haptics.push("success");`,
);
mockModule(
  "@/core/location/location",
  `export const getCurrentCoordinates = async () => {
  const state = globalThis.skyVmTest;
  state.fixes++;
  if (state.locationError) throw state.locationError;
  return { latitude: 30, longitude: 31 };
};`,
);
mockModule(
  "@/core/satellites/TrackingRepository",
  `export const readTracking = async () => {
  if (globalThis.skyVmTest.trackingFails) throw new Error("Unreadable");
  return { preferences: { mode: null, trackedIds: globalThis.skyVmTest.tracked } };
};`,
);
mockModule(
  "@/core/satellites/CatalogueRepository",
  `const record = id => ({ id, OBJECT_NAME: "SAT " + id });
export const GROUP_TTL_MS = 2 * 60 * 60 * 1000;
export const readCached = async () => {
  const state = globalThis.skyVmTest;
  return {
    catalogue: {
      updatedAt: state.updatedAt,
      objects: state.cached.map(id => ({ id, name: "SAT " + id, elements: record(id) })),
      brightIds: state.bright,
    },
    error: null,
  };
};
export const getElements = id => {
  const state = globalThis.skyVmTest;
  state.requests.push(id);
  const result = { elements: record(id), stale: false };
  return state.held === id
    ? new Promise(resolve => { state.release = () => resolve(result); })
    : Promise.resolve(result);
};`,
);
mockModule(
  "@/core/orbit/propagate",
  `export const fromSatelliteElements = ({ id, OBJECT_NAME }) => ({ id, name: OBJECT_NAME });`,
);
mockModule(
  "@/core/orbit/observer",
  `export const lookAngles = ({ id }, location, time) => {
  const { riseAt, ...look } = globalThis.skyVmTest.sky[id] ?? { azimuth: 0, elevation: -90, rangeKm: 9000 };
  return riseAt && time.getTime() >= riseAt ? { ...look, elevation: 5 } : look;
};
export const satelliteBearing = (satellite, location, time) => ({ ...lookAngles(satellite, location, time), sunlit: true });
export const cardinalDirection = angle => ["N", "NE", "E", "SE", "S", "SW", "W", "NW"][Math.round(((angle % 360) + 360) % 360 / 45) % 8];`,
);

const { useSkyFinderViewModel } =
  await import("../src/features/sky-finder/viewmodels/useSkyFinderViewModel.ts");
const { cameraAxes } =
  await import("../src/features/sky-finder/model/pointing.ts");
const { formatTime } = await import("../src/core/time/format.ts");

// The phone held upright, back camera level and facing magnetic north.
const sensors = {
  axes: cameraAxes({ alpha: 0, beta: Math.PI / 2, gamma: 0 }),
  declination: 0,
  calibrated: true,
  sensorState: "active",
};
const look = (azimuth, elevation, rangeKm = 1000) => ({
  azimuth,
  elevation,
  rangeKm,
});

async function open(overrides) {
  Object.assign(state, {
    id: "25544",
    sensors,
    sky: { 25544: look(90, 40) },
    cached: [25544],
    bright: [],
    tracked: [],
    trackingFails: false,
    locationError: null,
    held: null,
    release: null,
    requests: [],
    haptics: [],
    fixes: 0,
    cameraAsks: 0,
    updatedAt: Date.now(),
    ...overrides,
  });
  const hook = mountHook(useSkyFinderViewModel);
  return { hook, vm: await settle(hook) };
}

// Each round lets one more step of the GPS, catalogue and elements chain land.
async function settle(hook) {
  for (let round = 0; round < 4; round++) {
    hook.render();
    await flush();
  }
  return hook.render();
}

test("an invalid route id falls back to the ISS", async () => {
  const { hook, vm } = await open({ id: "abc" });
  assert.equal(vm.selectedSatellite, "25544");
  assert.equal(vm.eyebrow, "ISS · NORAD 25544");
  assert.deepEqual(vm.satellites, [
    { id: "25544", label: "ISS" },
    { id: "nearest", label: "Nearest" },
  ]);
  assert.deepEqual(state.requests, [25544]);
  assert.equal(state.fixes, 1);
  hook.unmount();
});

test("selecting a satellite sets the route param, which drives the target", async () => {
  const { hook, vm } = await open({
    tracked: [100],
    cached: [25544, 100],
    sky: { 25544: look(90, 40), 100: look(180, 20) },
  });
  vm.selectSatellite("100");
  assert.equal(state.id, "100");
  const next = await settle(hook);
  assert.equal(next.selectedSatellite, "100");
  assert.equal(next.targetName, "SAT 100");
  assert.equal(next.target.azimuth, "180° S");
  next.selectSatellite("nearest");
  assert.equal((await settle(hook)).selectedSatellite, "nearest");
  hook.unmount();
});

test("nearest mode targets the closest satellite above from the cached catalogue, with no fetch", async () => {
  const { hook, vm } = await open({
    id: "nearest",
    cached: [25544, 100, 200, 300],
    tracked: [100],
    bright: [200],
    sky: {
      25544: look(10, -20),
      100: look(90, 30, 900),
      200: look(270, 50, 500),
      300: look(0, 80, 100),
    },
  });
  assert.equal(vm.eyebrow, "SAT 200 · NORAD 200");
  assert.equal(vm.selectedSatellite, "nearest");
  assert.equal(vm.target.azimuth, "270° W");
  assert.equal(vm.dataState, "Live orbital calculation");
  assert.deepEqual(state.requests, []);
  hook.unmount();
});

test("a failed tracking read still finds the nearest bright satellite", async () => {
  const { hook, vm } = await open({
    id: "nearest",
    trackingFails: true,
    cached: [200],
    bright: [200],
    sky: { 25544: look(10, -20), 200: look(270, 50) },
  });
  assert.equal(vm.targetName, "SAT 200");
  // The ISS was missing from the cache, so it alone was fetched for comparison.
  assert.deepEqual(state.requests, [25544]);
  hook.unmount();
});

test("nearest mode with an old catalogue shows the bearing, marked as cached, without fetching", async () => {
  // Past the 48 hours after which getElements would refuse the cached copy.
  const { hook, vm } = await open({
    id: "nearest",
    updatedAt: Date.now() - 72 * 3_600_000,
    cached: [25544, 200],
    bright: [200],
    sky: { 25544: look(90, 30, 900), 200: look(270, 50, 500) },
  });
  assert.equal(vm.targetName, "SAT 200");
  assert.equal(vm.target.azimuth, "270° W");
  assert.equal(vm.dataState, "Using cached orbital data");
  assert.deepEqual(state.requests, []);

  // A new nearest target is still taken from the cache, not fetched.
  state.sky = { 25544: look(90, 30, 100), 200: look(270, 50, 500) };
  await new Promise((resolve) => setTimeout(resolve, 5100));
  const next = await settle(hook);
  assert.equal(next.targetName, "ISS");
  assert.equal(next.target.azimuth, "90° E");
  assert.equal(next.dataState, "Using cached orbital data");
  assert.deepEqual(state.requests, []);
  hook.unmount();
});

test("nearest mode says when nothing is up", async () => {
  const { hook, vm } = await open({
    id: "nearest",
    sky: { 25544: look(10, -20) },
  });
  assert.equal(vm.guidance, "No satellite is above your horizon right now");
  assert.equal(vm.eyebrow, "Nearest satellite");
  assert.equal(vm.target.azimuth, "—");
  assert.equal(vm.pointerAngle, 0);
  assert.equal(vm.camera.arrow, null);
  assert.deepEqual(state.requests, []);
  hook.unmount();
});

test("a target below the horizon gets an arrow but no marker, alignment or haptics", async () => {
  // On a whole minute, so the 30 second search step cannot change the text.
  const riseAt = (Math.floor(Date.now() / 60_000) + 60) * 60_000;
  const { hook, vm } = await open({
    sky: { 25544: { ...look(0, -2), riseAt } },
  });
  assert.equal(
    vm.guidance,
    `Below your horizon. Rises at ${formatTime(riseAt)}`,
  );
  assert.equal(vm.target.visible, "Below horizon");
  assert.equal(vm.aligned, false);
  // Dead ahead apart from the 2 degrees, yet never "aligned" under the ground.
  assert.equal(vm.camera.arrow.tone, "below");
  assert.ok(vm.camera.arrow.direction.y < 0);
  assert.ok(vm.camera.arrow.direction.z > 0.99);
  assert.equal(vm.camera.aligned, false);
  assert.equal(vm.camera.distance, "2° away · below horizon");
  assert.equal(vm.camera.marker, null);
  assert.deepEqual(state.haptics, []);
  hook.unmount();

  const never = await open({ sky: { 25544: look(0, -2) } });
  assert.equal(never.vm.guidance, "Below your horizon for the next 24 hours");
  assert.equal(never.vm.camera.arrow.tone, "below");
  never.hook.unmount();
});

test("switching satellites never shows the previous bearing or name", async () => {
  const { hook, vm } = await open({
    sky: { 25544: look(90, 40), 20580: look(200, 10) },
  });
  assert.equal(vm.target.azimuth, "90° E");
  state.held = 20580;
  state.id = "20580";
  const between = hook.render();
  assert.equal(between.targetName, "NORAD 20580");
  assert.equal(between.target.azimuth, "—");
  assert.equal(between.pointerAngle, 0);
  assert.equal(between.camera.arrow, null);
  assert.equal(between.guidance, "Retrieving orbit and GPS…");
  state.release();
  const after = await settle(hook);
  assert.equal(after.targetName, "SAT 20580");
  assert.equal(after.target.azimuth, "200° S");
  hook.unmount();
});

test("reliable sensors drive the guidance, readings, camera arrow and haptics", async () => {
  const { hook, vm } = await open({ sky: { 25544: look(90, 0.5) } });
  assert.equal(vm.guidance, "Turn slowly right and hold tilt");
  assert.equal(vm.heading, "0° N");
  assert.equal(vm.elevation, "0° up");
  assert.equal(Math.round(vm.pointerAngle), 90);
  assert.equal(vm.camera.arrow.tone, "seeking");
  assert.ok(vm.camera.arrow.direction.x > 0.99);
  assert.ok(Math.abs(vm.camera.arrow.direction.z) < 1e-9);
  assert.equal(vm.camera.distance, "90° away");
  assert.equal(vm.camera.marker, null);
  vm.camera.openCamera();
  assert.equal(hook.render().camera.open, true);
  assert.equal(state.cameraAsks, 1);

  state.sky = { 25544: look(0, 1) };
  state.id = "nearest";
  const aligned = await settle(hook);
  assert.equal(aligned.aligned, true);
  assert.equal(aligned.camera.arrow.tone, "aligned");
  assert.equal(aligned.camera.distance, "1° away");
  assert.equal(Math.round(aligned.camera.marker.x), 200);
  assert.deepEqual(state.haptics, ["success"]);

  state.sensors = { ...sensors, calibrated: false };
  const unsure = hook.render();
  assert.equal(unsure.guidance, "Calibrating compass — numeric target below");
  assert.equal(unsure.statusLabel, "Calibrating");
  assert.equal(unsure.camera.arrow, null);
  assert.equal(unsure.camera.distance, null);
  assert.equal(unsure.aligned, false);

  state.sensors = {
    ...sensors,
    declination: null,
    sensorState: "unavailable",
  };
  assert.equal(
    hook.render().guidance,
    "True north unavailable — use the numeric bearings",
  );
  state.sensors = { ...sensors, axes: null, sensorState: "unavailable" };
  assert.equal(
    hook.render().guidance,
    "Sensors unavailable — use the numeric bearings",
  );
  hook.unmount();
});

test("a blocked location is reported with its message", async () => {
  const { hook, vm } = await open({
    locationError: Object.assign(new Error("Allow location"), {
      blocked: true,
    }),
  });
  assert.equal(vm.guidance, "Allow location");
  assert.equal(vm.dataState, "Allow location");
  assert.equal(vm.locationBlocked, true);
  hook.unmount();
});
