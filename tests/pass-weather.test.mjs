import assert from "node:assert/strict";
import test from "node:test";
import { mockModule } from "./helpers/mock-modules.mjs";

const state = {
  cache: new Map(),
  requests: [],
  raw: null,
  offline: false,
  failWrite: false,
};
globalThis.passWeatherTest = state;
mockModule(
  "@/core/storage/jsonCache",
  `
const state = globalThis.passWeatherTest;
export const readJson = async key => state.cache.get(key) ?? null;
export const writeJson = async (key, value) => {
  if (state.failWrite) throw new Error("Disk full");
  state.cache.set(key, value);
};`,
);
const { getCloudForecast } =
  await import("../src/features/passes/model/WeatherService.ts");
const fetchBefore = globalThis.fetch;
globalThis.fetch = async (url) => {
  state.requests.push(url);
  if (state.offline) throw new Error("Offline");
  return new Response(JSON.stringify(state.raw), { status: 200 });
};
const location = { latitude: 30.04123, longitude: 31.24456 };
const key = "clouds-30.04-31.24.json";
const raw = {
  hourly: {
    time: ["2024-05-01T12:00", "2024-05-01T13:00"],
    cloud_cover: [10, 20],
  },
};

test("weather rounds request and cache coordinates identically and reuses fresh results", async () => {
  state.raw = raw;
  const forecast = await getCloudForecast(location);
  assert.deepEqual(forecast.cloudCover, [10, 20]);
  assert.equal(forecast.times[0], Date.parse("2024-05-01T12:00Z"));
  assert.match(state.requests[0], /latitude=30\.04&longitude=31\.24&/);
  assert.ok(state.cache.has(key));
  assert.deepEqual(
    await getCloudForecast({ latitude: 30.043, longitude: 31.242 }),
    forecast,
  );
  assert.equal(state.requests.length, 1);
});

test("stale weather survives a network failure while absent or invalid data stays unknown", async () => {
  state.cache.get(key).fetchedAt -= 2 * 3600000;
  state.offline = true;
  assert.deepEqual((await getCloudForecast(location)).cloudCover, [10, 20]);
  state.cache.clear();
  assert.equal(await getCloudForecast(location), null);
  state.offline = false;
  for (const hourly of [
    null,
    { time: [], cloud_cover: [] },
    { time: ["bad"], cloud_cover: [0] },
    { time: ["2024-05-01T12:00"], cloud_cover: [101] },
    { time: ["2024-05-01T12:00", "2024-05-01T11:00"], cloud_cover: [0, 0] },
  ]) {
    state.raw = { hourly };
    assert.equal(await getCloudForecast(location), null);
  }
});

test("failed cache writes still show live weather and the next call fetches again", async () => {
  state.raw = raw;
  state.failWrite = true;
  const before = state.requests.length;
  assert.ok(await getCloudForecast(location));
  assert.ok(await getCloudForecast(location));
  assert.equal(state.requests.length, before + 2);
});

test.after(() => {
  globalThis.fetch = fetchBefore;
});
