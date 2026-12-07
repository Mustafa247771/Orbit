import assert from "node:assert/strict";
import test from "node:test";
import { flush, mountHook } from "./helpers/hook-host.mjs";
import { mockModule } from "./helpers/mock-modules.mjs";

const state = { refreshes: [], focus: null };
globalThis.catalogueRetryTest = state;
// Keeps the focus callback so a test can leave and return to the screen.
mockModule(
  "expo-router",
  `
import { useEffect } from "react";
export const useFocusEffect = (fn) => {
  globalThis.catalogueRetryTest.focus = fn;
  useEffect(fn, [fn]);
};`,
);
mockModule(
  "react-native",
  `export const AppState = {
  currentState: "active",
  addEventListener: () => ({ remove() {} }),
};`,
);
mockModule(
  "@/core/satellites/CatalogueRepository",
  `const snapshot = { catalogue: null, error: null };
export const readCached = async () => snapshot;
export const needsRefresh = () => false;
export const refresh = async (retry) => {
  globalThis.catalogueRetryTest.refreshes.push(retry);
  return snapshot;
};`,
);

const { useCatalogue } =
  await import("../src/features/globe/viewmodels/useCatalogue.ts");

test("Try again forces one refresh; later focus visits use the normal checks", async (t) => {
  const hook = mountHook(useCatalogue);
  const cleanups = [];
  // The hook starts a 60-second timer, so always clean up or node keeps running.
  t.after(() => {
    cleanups.forEach((cleanup) => cleanup());
    hook.unmount();
  });
  let view = hook.render();
  await flush();
  assert.deepEqual(state.refreshes, []);

  view.retry();
  view = hook.render();
  await flush();
  assert.deepEqual(state.refreshes, [true]);

  // Leave the globe and come back with the same callback.
  for (let visit = 0; visit < 2; visit++) {
    cleanups.push(state.focus());
    await flush();
  }
  assert.deepEqual(state.refreshes, [true]);
});
