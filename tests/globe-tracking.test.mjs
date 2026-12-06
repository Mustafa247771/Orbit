import assert from "node:assert/strict";
import test from "node:test";
import { mockModule } from "./helpers/mock-modules.mjs";

// A small hook host lets these tests drive overlapping I/O without native views.
const slots = [];
let cursor = 0;
let queued = false;
let view;
let useTracking;
let uid = "alice";
const equalDeps = (a, b) =>
  a && a.length === b.length && a.every((value, i) => Object.is(value, b[i]));
function render() {
  cursor = 0;
  view = useTracking();
}
function schedule() {
  if (queued) return;
  queued = true;
  queueMicrotask(() => {
    queued = false;
    render();
  });
}
const host = {
  useState(initial) {
    const index = cursor++;
    slots[index] ??= {
      value: typeof initial === "function" ? initial() : initial,
    };
    return [
      slots[index].value,
      (next) => {
        const value =
          typeof next === "function" ? next(slots[index].value) : next;
        if (Object.is(value, slots[index].value)) return;
        slots[index].value = value;
        schedule();
      },
    ];
  },
  useMemo(create, deps) {
    const index = cursor++;
    if (!equalDeps(slots[index]?.deps, deps))
      slots[index] = { value: create(), deps };
    return slots[index].value;
  },
  useRef(initial) {
    const index = cursor++;
    slots[index] ??= { value: { current: initial } };
    return slots[index].value;
  },
  useCallback(callback, deps) {
    return host.useMemo(() => callback, deps);
  },
  useEffect(effect, deps) {
    const index = cursor++;
    if (equalDeps(slots[index]?.deps, deps)) return;
    slots[index]?.cleanup?.();
    slots[index] = { deps, cleanup: effect() };
  },
};
const prefs = (mode, ids = []) => ({ mode, trackedIds: ids });
let stored = prefs("bright", [16]);
let reads = 0;
let read = async () => ({
  preferences: stored,
  unsynced: false,
  initialized: true,
});
let write = async (_uid, next) => {
  stored = next;
  return { unsynced: false };
};
globalThis.__trackingHost = host;
globalThis.__trackingIO = {
  read: (...args) => {
    reads++;
    return read(...args);
  },
  write: (...args) => write(...args),
  user: () => ({ user: { uid } }),
};
mockModule(
  "react",
  `export const { useState, useMemo, useRef, useCallback, useEffect } = globalThis.__trackingHost;`,
);
mockModule(
  "@/features/auth/viewmodels/AuthProvider",
  `export const useAuthSession = () => globalThis.__trackingIO.user();`,
);
mockModule(
  "@/core/satellites/TrackingRepository",
  `
export const readTracking = (...args) => globalThis.__trackingIO.read(...args);
export const writeTracking = (...args) => globalThis.__trackingIO.write(...args);
`,
);
({ useTracking } =
  await import("../src/features/globe/viewmodels/useTracking.ts"));
const flush = () => new Promise((resolve) => setImmediate(resolve));
function deferred() {
  let resolve;
  const promise = new Promise((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

test("tracking loads once and retry reads again", async () => {
  render();
  await flush();
  assert.equal(view.loaded, true);
  assert.deepEqual(view.preferences, prefs("bright", [16]));
  assert.equal(reads, 1);
  stored = prefs("all", [16, 100001]);
  view.retry();
  await flush();
  assert.equal(reads, 2);
  assert.equal(view.preferences.mode, "all");
});

test("saving changes the mode and toggles tracked ids", async () => {
  assert.equal(await view.changeMode("tracked"), true);
  await flush();
  assert.equal(view.preferences.mode, "tracked");
  assert.equal(await view.toggleTracked(16), true);
  await flush();
  assert.deepEqual(view.preferences.trackedIds, [100001]);
  assert.deepEqual(stored, prefs("tracked", [100001]));
});

test("a second change while saving is refused", async () => {
  const pending = deferred();
  write = () => pending.promise;
  const first = view.changeMode("bright");
  await flush();
  assert.equal(view.saving, true);
  assert.equal(await view.changeMode("all"), false);
  pending.resolve({ unsynced: true });
  assert.equal(await first, true);
  await flush();
  assert.equal(view.preferences.mode, "bright");
  assert.match(view.notice, /sync to your account/);
});

test("two changes in the same tick write once, so neither overwrites the other", async () => {
  let writes = 0;
  const pending = deferred();
  write = () => {
    writes++;
    return pending.promise;
  };
  // Both run before the screen re-renders and disables its controls.
  const first = view.changeMode("all");
  const second = view.toggleTracked(7);
  assert.equal(await second, false);
  pending.resolve({ unsynced: false });
  assert.equal(await first, true);
  await flush();
  assert.equal(writes, 1);
});

test("switching accounts during a save never applies the old account's completion", async () => {
  const pending = deferred();
  write = () => pending.promise;
  const saving = view.changeMode("all");
  await flush();
  uid = "bob";
  read = async () => ({
    preferences: prefs("tracked", [2]),
    unsynced: false,
    initialized: true,
  });
  render();
  await flush();
  assert.deepEqual(view.preferences, prefs("tracked", [2]));
  pending.resolve({ unsynced: false });
  await saving;
  await flush();
  assert.deepEqual(view.preferences, prefs("tracked", [2]));
});

test("an account with no loaded cloud or phone copy cannot overwrite tracking defaults", async () => {
  uid = "offline";
  read = async () => ({
    preferences: prefs(null),
    unsynced: true,
    initialized: false,
  });
  render();
  await flush();
  assert.equal(view.loaded, false);
  assert.equal(await view.changeMode("all"), false);
  assert.match(view.error, /Connect to load/);
});
