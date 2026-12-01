import assert from "node:assert/strict";
import test from "node:test";

import { mockModule } from "./helpers/mock-modules.mjs";

const device = { granted: true, canAskAgain: true, fix: null, address: null, geocodeFails: false };
globalThis.__orbitLocationTest = device;
mockModule(
  "expo-location",
  `const device = globalThis.__orbitLocationTest;
export const Accuracy = { Balanced: 3 };
export const requestForegroundPermissionsAsync = async () => ({
  granted: device.granted,
  canAskAgain: device.canAskAgain,
});
export const getCurrentPositionAsync = async () => {
  if (!device.fix) throw new Error("no fix");
  return { coords: device.fix };
};
export const reverseGeocodeAsync = async () => {
  if (device.geocodeFails) throw new Error("geocoder down");
  return device.address ? [device.address] : [];
};`,
);

const { LocationError, formatCoordinates, getCurrentCoordinates, placeLabel } = await import(
  "../src/core/location/location.ts"
);

const cairo = { latitude: 30.0444, longitude: 31.2357 };

test("formatCoordinates writes hemispheres instead of signs", () => {
  assert.equal(formatCoordinates(cairo), "30.04° N, 31.24° E");
  assert.equal(formatCoordinates({ latitude: -33.8688, longitude: -70.6693 }), "33.87° S, 70.67° W");
});

test("getCurrentCoordinates returns the fix, with altitude only when known", async () => {
  device.granted = true;
  device.fix = { ...cairo, altitude: null, accuracy: 5 };
  assert.deepEqual(await getCurrentCoordinates(), cairo);
  device.fix = { ...cairo, altitude: 23 };
  assert.deepEqual(await getCurrentCoordinates(), { ...cairo, altitude: 23 });
});

test("getCurrentCoordinates throws friendly typed errors", async () => {
  device.granted = false;
  await assert.rejects(
    getCurrentCoordinates(),
    (error) =>
      error instanceof LocationError &&
      error.kind === "denied" &&
      !error.blocked &&
      /Settings/.test(error.message),
  );
  device.granted = true;
  device.fix = null;
  await assert.rejects(
    getCurrentCoordinates(),
    (error) => error instanceof LocationError && error.kind === "unavailable",
  );
});

test("a refusal the system will not ask about again is blocked", async () => {
  device.granted = false;
  device.canAskAgain = false;
  await assert.rejects(
    getCurrentCoordinates(),
    (error) => error instanceof LocationError && error.kind === "denied" && error.blocked,
  );
  device.granted = true;
  device.canAskAgain = true;
});

test("placeLabel uses city and region, without repeating a name", async () => {
  device.geocodeFails = false;
  device.address = { city: "Cairo", district: null, region: "Cairo Governorate", country: "Egypt" };
  assert.equal(await placeLabel(cairo), "Cairo, Cairo Governorate");
  device.address = { city: null, district: "Zamalek", region: null, country: "Egypt" };
  assert.equal(await placeLabel(cairo), "Zamalek, Egypt");
  device.address = { city: "Singapore", district: null, region: "Singapore", country: "Singapore" };
  assert.equal(await placeLabel(cairo), "Singapore");
});

test("placeLabel falls back to coordinates when the geocoder has no answer", async () => {
  device.address = null;
  assert.equal(await placeLabel(cairo), "30.04° N, 31.24° E");
  device.geocodeFails = true;
  assert.equal(await placeLabel(cairo), "30.04° N, 31.24° E");
});
