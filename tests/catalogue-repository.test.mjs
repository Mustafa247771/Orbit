import assert from "node:assert/strict";
import test from "node:test";
import { mockModule } from "./helpers/mock-modules.mjs";
import { elements } from "./fixtures/satellite-elements.mjs";

const now = Date.now();
const record = (id) => ({ ...elements, NORAD_CAT_ID: id });
const entry = (id, age) => ({ elements: record(id), fetchedAt: now - age });
const saved = {
  version: 1,
  groups: { visual: { fetchedAt: now, records: [record(16)] } },
  types: { fetchedAt: now, kinds: {} },
  objects: {
    100002: entry(100002, 3 * 3600_000),
    100003: entry(100003, 49 * 3600_000),
    100004: entry(100004, 3 * 3600_000),
  },
};
const writes = [];
globalThis.__catalogueStore = { saved, writes };
mockModule(
  "@/core/storage/jsonFile",
  `
export const readJson = async () => globalThis.__catalogueStore.saved;
export const writeJson = async (name, value) => { globalThis.__catalogueStore.writes.push(structuredClone(value)); };
`,
);
const requests = [];
let response = async () => {
  throw new Error("offline");
};
globalThis.fetch = async (url) => {
  requests.push(url);
  return response(url);
};
const { getElements, readCached } =
  await import("../src/core/satellites/CatalogueRepository.ts");
const json = (body) => new Response(JSON.stringify(body), { status: 200 });

test("fresh catalogue elements are reused without an object download", async () => {
  const result = await getElements(16);
  assert.equal(result.elements.NORAD_CAT_ID, 16);
  assert.equal(result.fetchedAt, now);
  assert.equal(result.stale, false);
  assert.equal(requests.length, 0);
  assert.equal((await readCached()).catalogue.objects[0].id, 16);
});

test("single-object OMM retrieval supports six-digit identifiers and coalesces requests", async () => {
  response = async () => json([record(100001)]);
  const first = getElements(100001);
  const second = getElements(100001);
  assert.equal(first, second);
  const result = await first;
  assert.equal(result.elements.NORAD_CAT_ID, 100001);
  assert.equal(result.stale, false);
  assert.match(requests.at(-1), /CATNR=100001&FORMAT=JSON$/);
  assert.equal(writes.at(-1).objects[100001].elements.NORAD_CAT_ID, 100001);
  const count = requests.length;
  assert.equal((await getElements(100001)).stale, false);
  assert.equal(requests.length, count);
});

test("offline uses recent stale OMM but refuses data older than 48 hours", async () => {
  response = async () => {
    throw new Error("offline");
  };
  assert.equal((await getElements(100002)).stale, true);
  await assert.rejects(getElements(100003), /could not be updated/);
});

test("malformed or wrong-object replies are never cached", async () => {
  const count = writes.length;
  for (const body of [
    "1 25544\n2 25544",
    [{ NORAD_CAT_ID: 100005 }],
    [record(999)],
  ]) {
    response = async () => json(body);
    await assert.rejects(getElements(100005), /could not be updated/);
  }
  assert.equal(writes.length, count);
  response = async () => json([{ ...record(100004), MEAN_MOTION: 0 }]);
  assert.equal((await getElements(100004)).stale, true);
  assert.equal(writes.length, count);
});

test("failed requests can be retried and invalid identifiers never reach the server", async () => {
  response = async () => json([record(100005)]);
  assert.equal((await getElements(100005)).elements.NORAD_CAT_ID, 100005);
  const count = requests.length;
  for (const id of [0, -1, 1.5, NaN, Infinity])
    await assert.rejects(getElements(id), /Invalid NORAD ID/);
  assert.equal(requests.length, count);
});
