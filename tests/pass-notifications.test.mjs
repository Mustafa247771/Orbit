import assert from "node:assert/strict";
import test from "node:test";

import { mockModule } from "./helpers/mock-modules.mjs";

const state = { scheduled: new Map(), granted: true };
globalThis.__orbitReminderTest = state;
mockModule(
  "expo-notifications",
  `const state = globalThis.__orbitReminderTest;
export const AndroidImportance = { HIGH: 4 };
export const IosAuthorizationStatus = { AUTHORIZED: 2, PROVISIONAL: 3, EPHEMERAL: 4 };
export const SchedulableTriggerInputTypes = { DATE: 'date', DAILY: 'daily' };
export const setNotificationHandler = () => {};
export const setNotificationChannelAsync = async () => {};
export const getPermissionsAsync = async () => ({ granted: state.granted, canAskAgain: true });
export const requestPermissionsAsync = getPermissionsAsync;
export const getAllScheduledNotificationsAsync = async () => [...state.scheduled.values()];
export const cancelScheduledNotificationAsync = async id => { state.scheduled.delete(id); };
export const scheduleNotificationAsync = async entry => {
  await new Promise(resolve => setTimeout(resolve, 5));
  state.scheduled.set(entry.identifier, entry);
  return entry.identifier;
};`,
);
mockModule("react-native", "export const Platform = { OS: 'android' };");

const { PASS_REMINDER_PREFIX, syncPassReminders } =
  await import("../src/features/passes/model/PassNotifications.ts");
const { LAUNCH_NOTIFICATION_PREFIX, syncLaunchNotifications } =
  await import("../src/features/launches/model/LaunchNotifications.ts");
const { cancelByPrefix, enqueueNotificationUpdate } =
  await import("../src/core/notifications/NotificationService.ts");

const iss = (...passes) => [{ satelliteId: 25544, name: "ISS", passes }];
const signOut = () =>
  enqueueNotificationUpdate(() =>
    cancelByPrefix(PASS_REMINDER_PREFIX, LAUNCH_NOTIFICATION_PREFIX),
  );
const pass = () => ({
  id: "25544-test",
  startAt: Date.now() + 3600000,
  endAt: Date.now() + 4000000,
  opticallyVisible: true,
  direction: "NW → SE",
  peakElevation: 45,
});
const launch = () => ({
  id: "launch-test",
  name: "Test launch",
  precision: "exact",
  net: new Date(Date.now() + 7200000).toISOString(),
});
const allOn = { launchReminders: true, dailyPicture: true, leadMinutes: 15 };

test("pass, launch and daily-picture reminders coexist and sign-out clears all Orbit reminders", async () => {
  state.scheduled.clear();
  state.granted = true;
  await syncPassReminders(
    10,
    iss(pass(), { ...pass(), id: "hidden", opticallyVisible: false }),
  );
  await syncLaunchNotifications(allOn, [launch()]);
  assert.ok(state.scheduled.has("orbit:pass:25544-test"));
  assert.ok(state.scheduled.has("orbit:notifications:launch:launch-test"));
  assert.ok(state.scheduled.has("orbit:notifications:daily-picture"));
  assert.equal(
    state.scheduled.get("orbit:notifications:daily-picture").trigger.type,
    "daily",
  );
  assert.equal(state.scheduled.size, 3);
  await signOut();
  assert.equal(state.scheduled.size, 0);
});

test("sign-out waits for an in-flight pass schedule before clearing it", async () => {
  const scheduling = syncPassReminders(10, iss(pass()));
  const cancelling = signOut();
  await Promise.all([scheduling, cancelling]);
  assert.equal(state.scheduled.size, 0);
});

test("denied permission clears scheduled pass alerts", async () => {
  state.granted = true;
  await syncPassReminders(10, iss(pass()));
  state.granted = false;
  await syncPassReminders(10, iss(pass()));
  assert.equal(state.scheduled.size, 0);
  state.granted = true;
});

test("offline launch refreshes keep launch reminders unless notifications were turned off", async () => {
  state.granted = true;
  await syncLaunchNotifications(allOn, [launch()]);
  await syncLaunchNotifications(allOn, null);
  assert.ok(state.scheduled.has("orbit:notifications:launch:launch-test"));
  state.granted = false;
  await syncLaunchNotifications(allOn, null);
  assert.equal(state.scheduled.size, 0);
  state.granted = true;
});

test("turning the daily picture off keeps launch reminders, and launches off keeps the daily picture", async () => {
  await syncLaunchNotifications(allOn, [launch()]);
  await syncLaunchNotifications({ ...allOn, dailyPicture: false }, [launch()]);
  assert.deepEqual(
    [...state.scheduled.keys()],
    ["orbit:notifications:launch:launch-test"],
  );
  await syncLaunchNotifications({ ...allOn, launchReminders: false }, null);
  assert.deepEqual(
    [...state.scheduled.keys()],
    ["orbit:notifications:daily-picture"],
  );
  await signOut();
});

test("launch reminders skip launches inside the lead time and pass reminders skip hidden passes", async () => {
  const { launchReminders } =
    await import("../src/features/launches/model/LaunchNotifications.ts");
  const { passReminders } =
    await import("../src/features/passes/model/PassNotifications.ts");
  const now = Date.now();
  const soon = {
    ...launch(),
    id: "soon",
    net: new Date(now + 5 * 60_000).toISOString(),
  };
  assert.deepEqual(
    launchReminders([soon, launch()], 15, now).map((item) => item.id),
    ["launch-test"],
  );
  const reminders = passReminders(
    10,
    iss(pass(), { ...pass(), id: "hidden", opticallyVisible: false }),
    now,
  );
  assert.deepEqual(
    reminders.map((item) => item.id),
    ["25544-test"],
  );
  assert.equal(reminders[0].href, "/passes/25544");
});

const at = (hours, id) => ({
  ...pass(),
  id,
  startAt: Date.now() + hours * 3_600_000,
  endAt: Date.now() + hours * 3_600_000 + 400_000,
});

test("telescope sources add named reminders for tracked satellites, soonest first", async () => {
  const { passReminders } =
    await import("../src/features/passes/model/PassNotifications.ts");
  const reminders = passReminders(15, [
    { satelliteId: 25544, name: "ISS", passes: [at(5, "iss-late")] },
    { satelliteId: 20580, name: "HST", passes: [at(2, "hst-soon")] },
  ]);
  assert.deepEqual(reminders.map((item) => item.id), ["hst-soon", "iss-late"]);
  assert.equal(reminders[0].title, "HST pass in 15 min");
  assert.equal(reminders[0].href, "/passes/20580");
  assert.equal(reminders[1].title, "ISS pass in 15 min");
});

test("reminders stop at three days and at thirty in total", async () => {
  const { passReminders, MAX_REMINDERS } =
    await import("../src/features/passes/model/PassNotifications.ts");
  const many = Array.from({ length: 40 }, (_, index) => at(1 + index, `p${index}`));
  const reminders = passReminders(10, [{ satelliteId: 1, name: "A", passes: many }]);
  assert.equal(reminders.length, MAX_REMINDERS);
  assert.equal(reminders[0].id, "p0");
  const far = passReminders(10, [{ satelliteId: 1, name: "A", passes: [at(80, "far")] }]);
  assert.equal(far.length, 0);
});
