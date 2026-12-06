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
  passes: null,
  tracked: [],
  trackingFails: false,
  params: [],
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
  `export const useLocalSearchParams = () => ({ id: "20580" });
export const router = { setParams: params => globalThis.passVmTest.params.push(params) };`,
);
mockModule(
  "@/features/auth/viewmodels/AuthProvider",
  `export const useAuthSession = () => ({ user: { uid: "me" } });`,
);
mockModule(
  "@/core/satellites/TrackingRepository",
  `export const readTracking = async () => {
  const state = globalThis.passVmTest;
  if (state.trackingFails) throw new Error("Unreadable");
  return { preferences: { mode: null, trackedIds: state.tracked } };
};`,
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
  return { elements: { name: "HST" }, stale: false };
};
export const readCached = async () => ({
  catalogue: { objects: [{ id: 25544, name: "ISS (ZARYA)" }, { id: 43013, name: "NOAA 20" }] },
  error: null,
});`,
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
  `export const predictPasses = () => globalThis.passVmTest.passes ?? [{
  id: "pass", startAt: Date.now() + 3600000, endAt: Date.now() + 3900000, peakAt: Date.now() + 3750000,
  direction: "N to S", durationMinutes: 5, peakElevation: 45, cloudPercent: null, opticallyVisible: false,
}];`,
);
const { usePassesViewModel } =
  await import("../src/features/passes/viewmodels/usePassesViewModel.ts");
const { useSatelliteChoices } =
  await import("../src/viewmodels/useSatelliteChoices.ts");

test("satellite choices list ISS, tracked satellites and the untracked route satellite", async () => {
  state.tracked = [43013, 25544, 99999];
  const hook = mountHook(usePassesViewModel);
  hook.render();
  await flush();
  const vm = hook.render();
  assert.deepEqual(vm.satellites, [
    { id: "25544", label: "ISS" },
    { id: "43013", label: "NOAA 20" },
    { id: "99999", label: "NORAD 99999" },
    { id: "20580", label: "NORAD 20580" },
  ]);
  assert.equal(vm.selectedSatellite, "20580");
  vm.selectSatellite("43013");
  assert.deepEqual(state.params, [{ id: "43013" }]);
  state.tracked = [];
  hook.unmount();
});

test("a failed tracking read keeps ISS and the current satellite, without another account's list", async () => {
  state.tracked = [43013];
  const hook = mountHook(useSatelliteChoices, ["alice", 20580]);
  hook.render();
  await flush();
  assert.equal(hook.render().length, 3);
  state.trackingFails = true;
  const fallback = [
    { id: "25544", label: "ISS" },
    { id: "20580", label: "NORAD 20580" },
  ];
  assert.deepEqual(hook.render("bob", 20580), fallback);
  await flush();
  assert.deepEqual(hook.render(), fallback);
  state.tracked = [];
  state.trackingFails = false;
  hook.unmount();
});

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
  assert.equal(vm.satelliteName, "HST");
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

test("the countdown prefers a later visible pass over an earlier hidden one", async () => {
  const pass = (id, hours, opticallyVisible) => {
    const startAt = Date.now() + hours * 3600000;
    return {
      id,
      startAt,
      peakAt: startAt + 150000,
      endAt: startAt + 300000,
      direction: "N to S",
      durationMinutes: 5,
      peakElevation: 45,
      cloudPercent: 0,
      opticallyVisible,
    };
  };
  state.location = { id: "saved", label: "Cairo", latitude: 30, longitude: 31 };
  state.offline = false;
  state.passes = [pass("hidden", 1, false), pass("visible", 30, true)];
  const hook = mountHook(usePassesViewModel);
  hook.render();
  await flush();
  const vm = hook.render();
  assert.equal(vm.next.id, "visible");
  assert.equal(vm.nextPass.quality, "Good");
  assert.deepEqual(
    vm.upcoming.map((item) => item.id),
    ["hidden", "visible"],
  );
  state.passes = null;
  hook.unmount();
});
