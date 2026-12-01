import assert from "node:assert/strict";
import test from "node:test";
import { flush, mountHook } from "./helpers/hook-host.mjs";
import { mockModule } from "./helpers/mock-modules.mjs";

const state = {
  location: null,
  weather: null,
  calls: 0,
  offline: false,
  settings: [],
  scheduled: ["existing ISS reminder"],
};
globalThis.passVmTest = state;
mockModule(
  "@/core/notifications/NotificationService",
  `
export const enqueueNotificationUpdate = task => task();
export const scheduleReminders = async (prefix, reminders) => { globalThis.passVmTest.scheduled = reminders; };`,
);
mockModule(
  "expo-router",
  `export const useLocalSearchParams = () => ({ id: "20580" });`,
);
mockModule(
  "./usePassLocations",
  `export const usePassLocations = () => ({ location: globalThis.passVmTest.location, locating: false });`,
);
mockModule(
  "@/features/profile/viewmodels/ProfileProvider",
  `
const profile = { settings: { minElevation: 10, maxCloud: 30, leadMinutes: 15, notifications: { passAlerts: true } } };
export const useAccountProfile = () => ({ profile, updateSettings: value => globalThis.passVmTest.settings.push(value) });`,
);
mockModule(
  "@/features/profile/viewmodels/useNotificationSettings",
  `export const useNotificationSettings = () => ({ error: null, toggle: async () => {} });`,
);
mockModule(
  "@/core/satellites/CatalogueRepository",
  `export const getElements = async () => {
  const state = globalThis.passVmTest;
  state.calls++;
  if (state.offline) throw new Error("Offline");
  return { elements: {}, stale: false };
};`,
);
mockModule(
  "@/core/orbit/propagate",
  `export const fromSatelliteElements = value => value;`,
);
mockModule(
  "../model/WeatherService",
  `export const getCloudForecast = async () => globalThis.passVmTest.weather;`,
);
mockModule(
  "../model/PassPredictionService",
  `export const predictPasses = () => [{
  id: "pass", startAt: Date.now() + 3600000, endAt: Date.now() + 3900000, peakAt: Date.now() + 3750000,
  direction: "N to S", durationMinutes: 5, peakElevation: 45, cloudPercent: null, opticallyVisible: false,
}];`,
);
const { usePassesViewModel } =
  await import("../src/features/passes/viewmodels/usePassesViewModel.ts");

test("missing locations skip prediction without a sample fallback", async () => {
  const hook = mountHook(usePassesViewModel);
  const vm = hook.render();
  await flush();
  assert.equal(vm.location, null);
  assert.equal(vm.loading, false);
  assert.equal(vm.error, null);
  assert.equal(state.calls, 0);
  assert.deepEqual(vm.upcoming, []);
  hook.unmount();
});

test("missing weather is a warning alongside passes; refresh and lead-time edits leave scheduling to NotificationSync", async () => {
  state.location = { id: "saved", label: "Cairo", latitude: 30, longitude: 31 };
  const hook = mountHook(usePassesViewModel);
  hook.render();
  await flush();
  let vm = hook.render();
  assert.equal(vm.noradId, 20580);
  assert.equal(vm.error, null);
  assert.match(vm.warning, /Cloud data is unavailable/);
  assert.equal(vm.upcoming.length, 1);
  vm.setLeadTime("30");
  assert.deepEqual(state.settings, [{ leadMinutes: 30 }]);
  state.offline = true;
  vm.refresh();
  hook.render();
  await flush();
  vm = hook.render();
  assert.equal(vm.error, "Offline");
  assert.equal(vm.warning, null);
  assert.deepEqual(vm.upcoming, []);
  assert.deepEqual(state.scheduled, ["existing ISS reminder"]);
  hook.unmount();
});
