import { mountHook, flush } from "./helpers/hook-host.mjs";
import { mockModule } from "./helpers/mock-modules.mjs";
import assert from "node:assert/strict";
import test from "node:test";

mockModule(
  "react-native",
  `export const AppState = { addEventListener: () => ({ remove() {} }) };`,
);
mockModule(
  "../model/apodLoader",
  `
export const loadDay = (...args) => globalThis.apodDayRequest(...args);
`,
);
const { useApodDay } =
  await import("../src/features/apod/viewmodels/useApodDay.ts");
const result = (date) => ({
  entry: { date },
  source: "live",
  error: null,
  fallbackFrom: null,
});

test("a quiet refresh of a new date never relabels the previous date's picture", async () => {
  const selected = Promise.withResolvers();
  const refresh = Promise.withResolvers();
  const requests = [];
  globalThis.apodDayRequest = (date, _today, force) => {
    requests.push({ date, force });
    if (date === "2024-01-01")
      return force ? refresh.promise : selected.promise;
    return Promise.resolve(result(date));
  };
  const hook = mountHook(useApodDay);
  try {
    hook.render();
    await flush();
    const today = hook.render().selected;
    assert.equal(hook.render().entry.date, today);
    hook.render().goToDate("2024-01-01");
    hook.render().refresh();
    refresh.reject(new Error("offline"));
    await flush();
    const failed = hook.render();
    assert.equal(failed.selected, "2024-01-01");
    assert.equal(failed.entry, null);
    assert.ok(failed.emptyError);
    selected.resolve(result("2024-01-01"));
    await flush();
    assert.equal(hook.render().entry, null);
    assert.equal(requests.at(-1).force, true);
  } finally {
    hook.unmount();
  }
});

test("Previous keeps stepping back while the fallback day is still loading", async () => {
  const daysBefore = (date, days) =>
    new Date(Date.parse(`${date}T00:00:00Z`) - days * 86_400_000)
      .toISOString()
      .slice(0, 10);
  // Today is not published; every older day stays loading.
  globalThis.apodDayRequest = (date, today) =>
    date === today
      ? Promise.resolve({
          ...result(daysBefore(today, 1)),
          fallbackFrom: today,
        })
      : new Promise(() => {});
  const hook = mountHook(useApodDay);
  try {
    const today = hook.render().selected;
    await flush();
    assert.equal(hook.render().entry.date, daysBefore(today, 1));
    hook.render().goPrevious();
    assert.equal(hook.render().selected, daysBefore(today, 2));
    assert.equal(hook.render().loading, true);
    hook.render().goPrevious();
    assert.equal(hook.render().selected, daysBefore(today, 3));
  } finally {
    hook.unmount();
  }
});
