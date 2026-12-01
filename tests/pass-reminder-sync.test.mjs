import assert from "node:assert/strict";
import test from "node:test";
import { mockModule } from "./helpers/mock-modules.mjs";

const state = {
  allowed: true,
  calls: [],
  weather: {},
  failure: false,
  release: null,
  current: null,
  tracked: [],
};
globalThis.passSyncTest = state;
mockModule(
  "@/core/notifications/NotificationService",
  `
export const notificationsAllowed = async () => globalThis.passSyncTest.allowed;
export const enqueueNotificationUpdate = task => task();
export const cancelByPrefix = async prefix => { globalThis.passSyncTest.calls.push(["cancel", prefix]); };`,
);
mockModule(
  "@/core/location/location",
  "export const getKnownCoordinates = async () => globalThis.passSyncTest.current;",
);
mockModule(
  "@/core/satellites/TrackingRepository",
  `export const readTracking = async uid => {
  globalThis.passSyncTest.calls.push(["tracking", uid]);
  return { preferences: { trackedIds: globalThis.passSyncTest.tracked } };
};`,
);
mockModule(
  "@/core/satellites/CatalogueRepository",
  `
export const getElements = async id => {
  const state = globalThis.passSyncTest;
  state.calls.push(["elements", id]);
  if (state.failure) throw new Error("Offline");
  if (state.release) await new Promise(resolve => { state.release = resolve; });
  return { elements: { id } };
};`,
);
mockModule(
  "@/core/orbit/propagate",
  "export const fromSatelliteElements = value => ({ id: value.id, name: `Sat ${value.id}` });",
);
mockModule(
  "./WeatherService",
  `export const getCloudForecast = async location => {
  globalThis.passSyncTest.calls.push(["weather", location.id]);
  return globalThis.passSyncTest.weather;
};`,
);
mockModule(
  "./PassPredictionService",
  `export const predictPasses = (satellite, location, weather, options) => {
  globalThis.passSyncTest.calls.push(["predict", location.id, options]);
  return [{ id: "visible" }];
};`,
);
mockModule(
  "./PassNotifications",
  `
export const PASS_REMINDER_PREFIX = "orbit:pass:";
export const syncPassReminders = async (minutes, passes) => { globalThis.passSyncTest.calls.push(["schedule", minutes, passes]); };`,
);
const { syncProfilePassReminders } =
  await import("../src/features/passes/model/PassReminderSync.ts");
const { pickPassLocation, reminderLocation } =
  await import("../src/features/passes/model/passLocation.ts");
const first = { id: "first", isDefault: false, latitude: 30, longitude: 31 };
const preferred = { ...first, id: "default", isDefault: true };
const profile = {
  uid: "owner",
  locations: [first, preferred],
  settings: {
    leadMinutes: 15,
    minElevation: 20,
    maxCloud: 30,
    observationMode: "naked-eye",
  },
};

test("pass location is the profile default, then first, and never a sample location", () => {
  assert.equal(pickPassLocation(profile), preferred);
  assert.equal(pickPassLocation({ locations: [first] }), first);
  assert.equal(pickPassLocation({ locations: [] }), null);
  assert.equal(pickPassLocation(null), null);
});

test("reminder location is the current position, else the saved default, else none", () => {
  const here = { latitude: 1, longitude: 2, altitude: 3 };
  assert.deepEqual(reminderLocation(profile, here), { ...here, id: "current" });
  assert.equal(reminderLocation(profile, null), preferred);
  assert.equal(reminderLocation({ locations: [] }, null), null);
});

test("reminders predict ISS over the profile default using its viewing settings", async () => {
  await syncProfilePassReminders(profile, () => true);
  assert.deepEqual(state.calls, [
    ["weather", "default"],
    ["elements", 25544],
    ["predict", "default", { minElevation: 20, maxCloud: 30 }],
    [
      "schedule",
      15,
      [{ satelliteId: 25544, name: "ISS", passes: [{ id: "visible" }] }],
    ],
  ]);
});

test("offline elements and missing weather keep existing reminders", async () => {
  state.calls = [];
  state.failure = true;
  await assert.rejects(
    syncProfilePassReminders(profile, () => true),
    /Offline/,
  );
  state.failure = false;
  state.weather = null;
  await syncProfilePassReminders(profile, () => true);
  assert.equal(
    state.calls.some(([name]) => name === "schedule" || name === "cancel"),
    false,
  );
  state.weather = {};
});

test("deleting all profile locations or revoking permission clears old reminders", async () => {
  state.calls = [];
  await syncProfilePassReminders({ ...profile, locations: [] }, () => true);
  state.allowed = false;
  await syncProfilePassReminders(profile, () => true);
  assert.deepEqual(state.calls, [
    ["cancel", "orbit:pass:"],
    ["cancel", "orbit:pass:"],
  ]);
  state.allowed = true;
});

test("an account or settings change during retrieval prevents stale scheduling", async () => {
  state.calls = [];
  state.release = true;
  let current = true;
  const pending = syncProfilePassReminders(profile, () => current);
  await new Promise((resolve) => setImmediate(resolve));
  current = false;
  state.release();
  await pending;
  state.release = null;
  assert.equal(
    state.calls.some(([name]) => name === "schedule" || name === "cancel"),
    false,
  );
});

test("the current position wins over saved places and works without any saved place", async () => {
  state.calls = [];
  state.current = { latitude: 5, longitude: 6 };
  await syncProfilePassReminders({ ...profile, locations: [] }, () => true);
  assert.deepEqual(state.calls[0], ["weather", "current"]);
  assert.equal(state.calls.some(([name]) => name === "cancel"), false);
  state.current = null;
});

test("telescope mode predicts tracked satellites too, naked eye only the ISS", async () => {
  state.calls = [];
  state.tracked = [25544, 20580];
  await syncProfilePassReminders(profile, () => true);
  assert.equal(state.calls.some(([name]) => name === "tracking"), false);
  state.calls = [];
  const telescope = {
    ...profile,
    settings: { ...profile.settings, observationMode: "telescope" },
  };
  await syncProfilePassReminders(telescope, () => true);
  assert.deepEqual(
    state.calls.filter(([name]) => name === "elements"),
    [["elements", 25544], ["elements", 20580]],
  );
  const scheduled = state.calls.find(([name]) => name === "schedule");
  assert.deepEqual(scheduled[2].map((source) => source.name), ["ISS", "Sat 20580"]);
  state.tracked = [];
});
