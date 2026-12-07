import assert from "node:assert/strict";
import test, { afterEach, mock } from "node:test";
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

const START = 1_800_000_000_000;
const GROUP_IDS = {
  visual: 201,
  active: 202,
  "fengyun-1c-debris": 203,
  "iridium-33-debris": 204,
  "cosmos-2251-debris": 205,
};
const ALL_GROUPS = Object.keys(GROUP_IDS);
const keyOf = (url) =>
  String(url).includes("/satcat/")
    ? "types"
    : new URL(url).searchParams.get("GROUP");
const blocked = () =>
  new Response("GP data has not updated since your last download.", {
    status: 403,
  });
const broken = () => new Response("boom", { status: 500 });

// Answers every CelesTrak download, except the keys in `failing`.
function celestrak(failing = {}) {
  response = async (url) => {
    const key = keyOf(url);
    if (failing[key]) return failing[key]();
    return json(
      key === "types"
        ? [{ NORAD_CAT_ID: 201, OBJECT_TYPE: "PAY" }]
        : [record(GROUP_IDS[key])],
    );
  };
}
const asked = (from) => requests.slice(from).map(keyOf);

// A new copy of the repository with nothing saved: it keeps its state in module variables.
let copies = 0;
async function freshRepository() {
  const store = globalThis.__catalogueStore;
  const original = store.saved;
  store.saved = null;
  const repository = await import(
    `../src/core/satellites/CatalogueRepository.ts?copy=${++copies}`
  );
  await repository.readCached();
  store.saved = original;
  return repository;
}

afterEach(() => mock.timers.reset());

test("a 403 stops the round; every due group is retried after 30 minutes", async () => {
  mock.timers.enable({ apis: ["Date"], now: START });
  const repository = await freshRepository();
  celestrak({ visual: blocked });
  const first = requests.length;
  const written = writes.length;

  const result = await repository.refresh();
  assert.deepEqual(asked(first), ["visual"]);
  assert.match(result.error, /no newer bright objects data yet/);
  assert.equal(result.catalogue, null);
  assert.equal(writes.length, written);
  assert.equal(repository.needsRefresh(), false);

  celestrak();
  const count = requests.length;
  mock.timers.tick(30 * 60_000 - 1);
  assert.equal(repository.needsRefresh(), false);
  await repository.refresh();
  assert.equal(requests.length, count);

  mock.timers.tick(1);
  assert.equal(repository.needsRefresh(), true);
  const retried = await repository.refresh();
  assert.deepEqual(asked(count), [...ALL_GROUPS, "types"]);
  assert.equal(retried.error, null);
  assert.equal(retried.catalogue.objects.length, 5);
});

test("another HTTP failure also continues and is retried after 30 minutes", async () => {
  mock.timers.enable({ apis: ["Date"], now: START });
  const repository = await freshRepository();
  celestrak({ active: broken });
  const first = requests.length;

  const result = await repository.refresh();
  assert.deepEqual(asked(first), [...ALL_GROUPS, "types"]);
  assert.match(result.error, /HTTP 500/);
  assert.equal(result.catalogue.objects.length, 4);

  celestrak();
  const count = requests.length;
  mock.timers.tick(30 * 60_000 - 1);
  assert.equal(repository.needsRefresh(), false);
  await repository.refresh();
  assert.equal(requests.length, count);

  mock.timers.tick(1);
  assert.equal(repository.needsRefresh(), true);
  const retried = await repository.refresh();
  assert.deepEqual(asked(count), ["active"]);
  assert.equal(retried.error, null);
});

test("with several failures the first message is kept and every failed group waits 30 minutes", async () => {
  mock.timers.enable({ apis: ["Date"], now: START });
  const repository = await freshRepository();
  celestrak({ visual: blocked, active: broken });

  const result = await repository.refresh();
  assert.match(result.error, /no newer bright objects data yet/);
  assert.doesNotMatch(result.error, /HTTP 500/);
  mock.timers.tick(30 * 60_000 - 1);
  assert.equal(repository.needsRefresh(), false);
  mock.timers.tick(1);
  assert.equal(repository.needsRefresh(), true);
});

test("a failed connection stops after the first group and is retried in 5 minutes", async () => {
  mock.timers.enable({ apis: ["Date"], now: START });
  const repository = await freshRepository();
  response = async () => {
    throw new Error("offline");
  };
  const first = requests.length;

  const result = await repository.refresh();
  assert.deepEqual(asked(first), ["visual"]);
  assert.match(result.error, /could not be updated/);

  mock.timers.tick(5 * 60_000 - 1);
  assert.equal(repository.needsRefresh(), false);
  mock.timers.tick(1);
  assert.equal(repository.needsRefresh(), true);
});

test("a refresh that downloads nothing keeps the same catalogue object", async () => {
  mock.timers.enable({ apis: ["Date"], now: START });
  const repository = await freshRepository();
  celestrak();
  const loaded = (await repository.refresh()).catalogue;
  assert.equal(loaded.objects.length, 5);

  // Nothing is due yet.
  assert.equal((await repository.refresh()).catalogue, loaded);
  assert.equal((await repository.refresh(true)).catalogue, loaded);

  // Offline once the groups are due.
  mock.timers.tick(2 * 60 * 60_000);
  response = async () => {
    throw new Error("offline");
  };
  assert.equal((await repository.refresh()).catalogue, loaded);

  // CelesTrak refusing, then still inside the 30-minute cooldown.
  celestrak({ visual: blocked });
  assert.equal((await repository.refresh(true)).catalogue, loaded);
  assert.equal((await repository.refresh()).catalogue, loaded);

  // New data does give a new object.
  celestrak();
  const updated = (await repository.refresh(true)).catalogue;
  assert.notEqual(updated, loaded);
  assert.equal(updated.objects.length, 5);
});
