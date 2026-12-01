import { mockModule } from "./helpers/mock-modules.mjs";
import assert from "node:assert/strict";
import test, { beforeEach } from "node:test";

mockModule(
  "@/core/storage/jsonCache",
  `
export const readJson = async () => globalThis.apodCache;
export const writeJson = async (_name, value) => { globalThis.apodCache = value; };
`,
);
mockModule(
  "./ApodService",
  `
export const getDay = (...args) => globalThis.apodNetwork.day(...args);
export const getRange = (...args) => globalThis.apodNetwork.range(...args);
`,
);
const { loadDay, loadDates } =
  await import("../src/features/apod/model/apodLoader.ts");
const { ApodError } = await import("../src/features/apod/model/Apod.ts");
const { addDays } = await import("../src/features/apod/model/apodDates.ts");
const entry = (date) => ({
  date,
  title: date,
  explanation: "Picture",
  kind: "image",
  imageUrl: `https://example.com/${date}.jpg`,
  hdUrl: null,
  thumbnailUrl: null,
  videoUrl: null,
  copyright: null,
  pageUrl: "https://example.com",
});
const calls = [];
beforeEach(() => {
  globalThis.apodCache = null;
  calls.length = 0;
  globalThis.apodNetwork = {
    day: async (date) => {
      calls.push([date]);
      return entry(date);
    },
    range: async (start, end) => {
      calls.push([start, end]);
      const entries = [];
      for (let date = start; date <= end; date = addDays(date, 1))
        entries.push(entry(date));
      return entries;
    },
  };
});

test("archive ranges never cross the excluded selected day", async () => {
  const dates = ["2024-01-01", "2024-01-02", "2024-01-04", "2024-01-05"];
  assert.deepEqual(
    (await loadDates(dates, "2024-01-05")).map((item) => item.date),
    dates,
  );
  assert.deepEqual(calls, [
    ["2024-01-01", "2024-01-02"],
    ["2024-01-04", "2024-01-05"],
  ]);
});

test("day navigation and forced archive refresh share a pending date", async () => {
  const network = Promise.withResolvers();
  globalThis.apodNetwork.day = (date) => {
    calls.push([date]);
    return date === "2024-01-02"
      ? network.promise
      : Promise.resolve(entry(date));
  };
  const day = loadDay("2024-01-02", "2024-01-03");
  const archive = loadDates(["2024-01-01", "2024-01-02"], "2024-01-03", true);
  await new Promise((resolve) => setImmediate(resolve));
  assert.deepEqual(calls, [["2024-01-02"], ["2024-01-01"]]);
  network.resolve(entry("2024-01-02"));
  assert.equal((await day).entry.date, "2024-01-02");
  assert.deepEqual(
    (await archive).map((item) => item.date),
    ["2024-01-01", "2024-01-02"],
  );
});

test("a failed refresh serves the stale day with an offline message", async () => {
  await loadDay("2024-01-02", "2024-01-03");
  globalThis.apodNetwork.day = async () => {
    throw new ApodError("network", "offline");
  };
  const result = await loadDay("2024-01-02", "2024-01-03", true);
  assert.equal(result.source, "cache");
  assert.equal(result.entry.date, "2024-01-02");
  assert.match(result.error, /connection/);
});

test("an unpublished today falls back while the archive retains its earlier days", async () => {
  globalThis.apodNetwork.day = async (date) => {
    if (date === "2024-01-03") throw new ApodError("not-published", "not yet");
    return entry(date);
  };
  const result = await loadDay("2024-01-03", "2024-01-03");
  assert.equal(result.entry.date, "2024-01-02");
  assert.equal(result.fallbackFrom, "2024-01-03");
  globalThis.apodNetwork.range = async (start, end) => {
    calls.push([start, end]);
    if (end === "2024-01-03") throw new ApodError("not-published", "not yet");
    return [entry(start), entry(end)];
  };
  const archive = await loadDates(
    ["2024-01-01", "2024-01-02", "2024-01-03"],
    "2024-01-03",
    true,
  );
  assert.deepEqual(
    archive.map((item) => item.date),
    ["2024-01-01", "2024-01-02"],
  );
  assert.deepEqual(calls, [
    ["2024-01-01", "2024-01-03"],
    ["2024-01-01", "2024-01-02"],
  ]);
});
