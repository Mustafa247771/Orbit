import assert from "node:assert/strict";
import test, { mock } from "node:test";
import { mountHook } from "./helpers/hook-host.mjs";
import { mockModule } from "./helpers/mock-modules.mjs";

// The hook host above mocks react; these mocks replace the native-only parts.
const calls = [];
globalThis.__globeCalls = calls;
mockModule(
  "expo-router",
  `export const router = { push: (href) => globalThis.__globeCalls.push(["push", href]) };`,
);
mockModule(
  "@/core/audio",
  `export const playSound = (name) => globalThis.__globeCalls.push(["sound", name]);`,
);
mockModule(
  "@/core/preferences",
  `export const selectionHaptic = () => globalThis.__globeCalls.push(["haptic"]);`,
);
mockModule(
  "@/features/auth/viewmodels/AuthProvider",
  `export const useAuthSession = () => ({ canAccessAccount: globalThis.__globeSignedIn });`,
);
mockModule(
  "@/core/orbit/details",
  `export const satelliteDetails = (satellite) => ({ id: satellite.id, at: globalThis.__globeNow });`,
);
mockModule(
  "./formatDetails",
  `export const formatDetails = (raw, units) => ({ ...raw, units });`,
);

const { useVisibleObjects } =
  await import("../src/features/globe/viewmodels/useVisibleObjects.ts");
const { useSelection } =
  await import("../src/features/globe/viewmodels/useSelection.ts");
const { useGlobeMenu } =
  await import("../src/features/globe/viewmodels/useGlobeMenu.ts");

const objects = [{ id: 1 }, { id: 2 }, { id: 3 }];

test("tracking an object does not rebuild the list in All or Bright", () => {
  const bright = new Set([2]);
  const host = mountHook(useVisibleObjects, [objects, "all", new Set([1]), bright]);
  const first = host.render();

  assert.equal(host.render(objects, "all", new Set([1, 3]), bright), first);
  assert.equal(host.render(objects, "all", new Set([1, 3]), new Set([2, 3])), first);

  const shown = host.render(objects, "bright", new Set([1]), bright);
  assert.deepEqual(shown.map((item) => item.id), [2]);
  // Tracking another object is irrelevant to Bright, so the list is the same one.
  assert.equal(host.render(objects, "bright", new Set([1, 3]), bright), shown);
  host.unmount();
});

test("tracked mode follows the tracked set", () => {
  const host = mountHook(useVisibleObjects, [
    objects,
    "tracked",
    new Set([1]),
    new Set(),
  ]);
  assert.deepEqual(host.render().map((item) => item.id), [1]);
  assert.deepEqual(
    host.render(objects, "tracked", new Set([1, 3]), new Set()).map((i) => i.id),
    [1, 3],
  );
  host.unmount();
});

const catalogueOf = (...ids) => ({
  objects: new Map(ids.map((id) => [id, { id }])),
  get: (id) => (ids.includes(id) ? { id } : undefined),
});

test("selecting shows the details and clearing removes them", () => {
  globalThis.__globeNow = "t0";
  const catalogue = catalogueOf(1, 2);
  const getDate = () => new Date(0);
  const host = mountHook(useSelection, [catalogue, getDate, "metric"]);

  host.render().selectSatellite(2);
  const view = host.render();
  assert.equal(view.selectedId, 2);
  assert.deepEqual(view.details, { id: 2, at: "t0", units: "metric" });

  view.clearSelection();
  const cleared = host.render();
  assert.equal(cleared.selectedId, null);
  assert.equal(cleared.details, null);
  host.unmount();
});

test("a refresh that drops the selected object clears the selection", () => {
  const getDate = () => new Date(0);
  const host = mountHook(useSelection, [catalogueOf(1, 2), getDate, "metric"]);

  host.render().selectSatellite(2);
  assert.equal(host.render().selectedId, 2);

  // The next catalogue no longer has object 2.
  host.render(catalogueOf(1), getDate, "metric");
  const after = host.render();
  assert.equal(after.selectedId, null);
  assert.equal(after.details, null);
  host.unmount();
});

test("the menu only opens for a signed-in account and gives feedback", () => {
  calls.length = 0;
  globalThis.__globeSignedIn = false;
  const host = mountHook(useGlobeMenu);

  host.render().toggleMenu();
  assert.equal(host.render().menuOpen, false);
  assert.deepEqual(calls, []);

  globalThis.__globeSignedIn = true;
  host.render().toggleMenu();
  assert.equal(host.render().menuOpen, true);
  assert.deepEqual(calls, [["haptic"], ["sound", "menuSwoosh"]]);
  host.unmount();
});

test("a second tap on a star while its screen opens is ignored", () => {
  calls.length = 0;
  globalThis.__globeSignedIn = true;
  const clock = mock.method(Date, "now", () => 10_000);
  const host = mountHook(useGlobeMenu);
  const { openMenuItem } = host.render();

  openMenuItem("/apod");
  openMenuItem("/apod");
  assert.deepEqual(
    calls.filter(([kind]) => kind === "push"),
    [["push", "/apod"]],
  );

  clock.mock.mockImplementation(() => 11_000);
  openMenuItem("/passes");
  assert.deepEqual(
    calls.filter(([kind]) => kind === "push"),
    [
      ["push", "/apod"],
      ["push", "/passes"],
    ],
  );
  clock.mock.restore();
  host.unmount();
});
