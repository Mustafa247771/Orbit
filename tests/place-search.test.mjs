import { mockModule } from "./helpers/mock-modules.mjs";
import assert from "node:assert/strict";
import test from "node:test";

const device = { lookups: 0, hang: false };
globalThis.placeSearchTest = device;
globalThis.__DEV__ = false;
mockModule(
  "expo-location",
  `const device = globalThis.placeSearchTest;
export const Accuracy = { Balanced: 3 };
export const requestForegroundPermissionsAsync = async () => ({ granted: true });
export const getCurrentPositionAsync = async () => ({ coords: {} });
export const reverseGeocodeAsync = async () => [];
export const geocodeAsync = () => {
  device.lookups++;
  return device.hang ? new Promise(() => {}) : Promise.resolve([{ latitude: 1, longitude: 2 }]);
};`,
);
mockModule("react-native", `export const Platform = { OS: "android" };`);
process.env.EXPO_PUBLIC_GOOGLE_MAPS_API_KEY = "test-key";

const { searchPlaces } = await import("../src/features/profile/model/LocationService.ts");

const answers = (body, status = 200) => {
  globalThis.fetch = async (url, init) => {
    device.request = { url: String(url), headers: init.headers };
    return new Response(JSON.stringify(body), { status });
  };
};

test("Google v4 results are read, with the key in a header and never in the URL", async () => {
  answers({
    results: [
      { formattedAddress: "Cairo, Egypt", location: { latitude: 30, longitude: 31 } },
      { formattedAddress: "Nowhere" },
    ],
  });
  assert.deepEqual(await searchPlaces("Cairo / Giza"), [
    { name: "Cairo, Egypt", latitude: 30, longitude: 31 },
  ]);
  assert.match(device.request.url, /^https:\/\/geocode\.googleapis\.com\/v4\/geocode\/address\?/);
  assert.match(device.request.url, /addressQuery=Cairo%20%2F%20Giza/);
  assert.ok(!device.request.url.includes("test-key"));
  assert.equal(device.request.headers["X-Goog-Api-Key"], "test-key");
});

test("an unknown address is no results, without asking the phone", async () => {
  const before = device.lookups;
  answers({});
  assert.deepEqual(await searchPlaces("qqzzxx"), []);
  assert.equal(device.lookups, before);
});

test("a refused key falls back to the phone's lookup", async () => {
  answers({ error: { message: "denied" } }, 403);
  const [place] = await searchPlaces("Cairo");
  assert.deepEqual([place.latitude, place.longitude], [1, 2]);
});

test("a phone lookup that never answers ends with a message", async (t) => {
  answers({}, 403);
  device.hang = true;
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const rejected = assert.rejects(searchPlaces("Cairo"), /Could not search for places/);
  for (let turn = 0; turn < 5; turn++) await new Promise((resolve) => setImmediate(resolve));
  t.mock.timers.tick(15_000);
  await rejected;
  device.hang = false;
});
