import { flush, mountHook } from "./helpers/hook-host.mjs";
import { mockModule } from "./helpers/mock-modules.mjs";
import assert from "node:assert/strict";
import test, { beforeEach } from "node:test";

mockModule(
  "@/core/storage/jsonCache",
  `export const readJson = async (key) => globalThis.launchTest.disk.get(key) ?? null;
export const writeJson = async (key, value) => { globalThis.launchTest.disk.set(key, value); };`,
);
mockModule(
  "react-native",
  `export const Platform = { get OS() { return globalThis.launchTest.os; }, get Version() { return globalThis.launchTest.version; } };
export const AppState = { addEventListener: () => ({ remove() {} }) };`,
);
mockModule(
  "expo-calendar/legacy",
  `export const requestCalendarPermissionsAsync = async () => { globalThis.launchTest.asked++; return globalThis.launchTest.calendar; };
export const createEventInCalendarAsync = async (event) => { globalThis.launchTest.events.push(event); };`,
);
mockModule(
  "@/core/notifications/NotificationService",
  `export const notificationsAllowed = async () => globalThis.launchTest.allowed;
export const requestNotificationAccess = async () => { globalThis.launchTest.prompts++; return { allowed: false, blocked: true }; };
export const enqueueNotificationUpdate = (task) => task();
export const cancelByPrefix = async () => {};
export const scheduleDailyReminder = async () => {};
export const scheduleReminders = async (prefix, items) => { globalThis.launchTest.scheduled.push(items); };`,
);
mockModule(
  "@/features/auth/viewmodels/AuthProvider",
  `export const useAuthSession = () => ({ ready: true, user: { uid: "me" } });`,
);
mockModule(
  "@/features/profile/viewmodels/ProfileProvider",
  `const profile = { settings: { leadMinutes: 15, notifications: { launchReminders: true, dailyPicture: false } } };
export const useAccountProfile = () => ({ profile, loading: false });`,
);

const { mapLaunch, parseApiLaunches, parseCachedLaunches, upcomingLaunches } =
  await import("../src/features/launches/model/launchMapping.ts");
const { getUpcomingLaunches } = await import(
  "../src/features/launches/model/LaunchService.ts"
);
const { launchReminders } = await import(
  "../src/features/launches/model/LaunchNotifications.ts"
);
const { addLaunchToCalendar } = await import(
  "../src/features/launches/model/launchCalendar.ts"
);
const { launchView } = await import(
  "../src/features/launches/viewmodels/launchViews.ts"
);
const { useLaunchesViewModel } = await import(
  "../src/features/launches/viewmodels/useLaunchesViewModel.ts"
);

const HOUR = 3_600_000;
const ID = "11111111-2222-3333-4444-555555555555";
const OTHER = "99999999-2222-3333-4444-555555555555";
const realNow = Date.now;
let skew = 0;

const raw = (over = {}) => ({
  id: ID,
  name: "Falcon 9 | Test",
  net: new Date(Date.now() + 48 * HOUR).toISOString(),
  net_precision: { id: 1, abbrev: "MIN" },
  ...over,
});
const monthOnly = (id = OTHER) =>
  raw({
    id,
    net: "2099-12-31T00:00:00Z",
    net_precision: { id: 7, abbrev: "M" },
  });
const answer = (...results) => {
  globalThis.fetch = async () => {
    globalThis.launchTest.requests++;
    return new Response(JSON.stringify({ results }));
  };
};
const fail = (status) => {
  globalThis.fetch = async () => {
    globalThis.launchTest.requests++;
    if (!status) throw new TypeError("offline");
    return new Response("{}", { status });
  };
};

beforeEach(() => {
  skew += 24 * 7 * HOUR; // Past any minimum gap left by the previous test.
  Date.now = () => realNow() + skew;
  globalThis.launchTest = {
    disk: new Map(),
    os: "android",
    version: 36,
    calendar: { granted: false, canAskAgain: false },
    allowed: true,
    asked: 0,
    prompts: 0,
    requests: 0,
    events: [],
    scheduled: [],
  };
});

const settle = async (hook) => {
  for (let i = 0; i < 8; i++) {
    hook.render();
    await new Promise((resolve) => setTimeout(resolve, 2));
    await flush();
  }
  return hook.render();
};

async function open(t, ...args) {
  const hook = mountHook(useLaunchesViewModel, args);
  t.after(() => hook.unmount());
  return { hook, vm: await settle(hook) };
}

test("the API's precision decides how much of the time is trusted", () => {
  const precision = (id) => mapLaunch(raw({ net_precision: { id } })).precision;
  assert.deepEqual([0, 1, 2, 5, 6, 7, 14].map(precision), [
    "exact",
    "exact",
    "hour",
    "day",
    "rough",
    "rough",
    "rough",
  ]);
});

test("a list cached without a precision is not read as exact", () => {
  const [launch] = parseApiLaunches({ results: [raw()] });
  const { precision, ...old } = launch;
  assert.equal(precision, "exact");
  assert.equal(parseCachedLaunches([old]), null);
});

test("a placeholder date gets no reminder, countdown or calendar event", async () => {
  const [exact, month] = parseApiLaunches({ results: [raw(), monthOnly()] });
  const reminders = launchReminders([exact, month], 15);
  assert.deepEqual(reminders.map((item) => item.id), [ID]);
  assert.equal(reminders[0].href, `/launches?id=${ID}`);

  const view = launchView(month, Date.now(), false);
  assert.equal(view.countdownSeconds, null);
  assert.equal(view.dateMain, "TBD");
  assert.equal(view.timing, "Date to be confirmed");
  assert.match(view.target, /^Expected .*2099/);
  assert.equal(view.canAddToCalendar, false);
  await assert.rejects(addLaunchToCalendar(month), /no confirmed time/);
  assert.equal(globalThis.launchTest.events.length, 0);
});

test("an hour-only time is shown as approximate, with no reminder", () => {
  const launch = mapLaunch(raw({ net_precision: { id: 2, abbrev: "HR" } }));
  const view = launchView(launch, Date.now(), false);
  assert.equal(view.countdownSeconds, null);
  assert.match(view.target, /^About /);
  assert.match(view.timing, /^In about /);
  assert.equal(launchReminders([launch], 15).length, 0);
});

test("after liftoff the card stops calling it the next launch", () => {
  const launch = mapLaunch(raw({ net: new Date(Date.now() - 40 * 60_000).toISOString() }));
  const view = launchView(launch, Date.now(), true);
  assert.match(view.eyebrow, /^Liftoff time passed/);
  assert.equal(view.countdownSeconds, null);
  assert.equal(view.timing, "T+ 40m");
  assert.equal(view.canAddToCalendar, false);
});

test("a day or period entry outlives its placeholder by a day", () => {
  const net = "2026-12-31T00:00:00Z";
  const list = [{ ...mapLaunch(monthOnly()), net }];
  assert.equal(upcomingLaunches(list, Date.parse(net) + 5 * HOUR).length, 1);
  assert.equal(upcomingLaunches(list, Date.parse(net) + 25 * HOUR).length, 0);
});

test("Android and iOS 17 open the editor without asking for the calendar", async () => {
  const launch = mapLaunch(raw());
  await addLaunchToCalendar(launch);
  Object.assign(globalThis.launchTest, { os: "ios", version: "17.4" });
  await addLaunchToCalendar(launch);
  assert.equal(globalThis.launchTest.asked, 0);
  assert.equal(globalThis.launchTest.events.length, 2);

  globalThis.launchTest.version = "16.7";
  await assert.rejects(addLaunchToCalendar(launch), { blocked: true });
  assert.equal(globalThis.launchTest.events.length, 2);
});

test("a failed pull says why and marks the list as a saved copy", async (t) => {
  answer(raw());
  const { hook, vm } = await open(t);
  assert.equal(vm.sourceTag.tone, "accent");
  assert.equal(vm.notice, null);

  skew += 2 * 60_000;
  fail(429);
  vm.refresh();
  const after = await settle(hook);
  assert.equal(after.sourceTag.label, "Saved copy");
  assert.match(after.notice, /limiting requests.*Showing data saved/);
  assert.ok(after.featured);
});

test("pulling again within a minute does not spend another request", async (t) => {
  answer(raw());
  const { hook, vm } = await open(t);
  vm.refresh();
  await settle(hook);
  assert.equal(globalThis.launchTest.requests, 1);
  skew += 2 * 60_000;
  hook.render().refresh();
  await settle(hook);
  assert.equal(globalThis.launchTest.requests, 2);
});

test("two callers returning to the app share one request", async () => {
  answer(raw());
  await Promise.all([getUpcomingLaunches(), getUpcomingLaunches()]);
  assert.equal(globalThis.launchTest.requests, 1);

  skew += HOUR; // The saved list is now past its lifetime.
  await Promise.all([getUpcomingLaunches(), getUpcomingLaunches()]);
  assert.equal(globalThis.launchTest.requests, 2);
});

test("a first load that fails shows plain wording", async (t) => {
  fail();
  const { vm } = await open(t);
  assert.equal(vm.emptyState.title, "Launch data unavailable");
  assert.match(vm.emptyState.message, /Check your connection/);
});

test("a launch leaves a screen left open an hour after liftoff", async (t) => {
  answer(raw({ net: new Date(Date.now() + 60_000).toISOString() }), monthOnly());
  const { hook, vm } = await open(t);
  assert.equal(vm.featured.id, ID);
  skew += 2 * HOUR;
  fail();
  await new Promise((resolve) => setTimeout(resolve, 1100));
  assert.equal((await settle(hook)).featured.id, OTHER);
});

test("opening the screen schedules reminders from the loaded list", async (t) => {
  answer(raw(), monthOnly());
  await open(t);
  const items = globalThis.launchTest.scheduled.at(-1);
  assert.deepEqual(items.map((item) => item.id), [ID]);
  assert.equal(globalThis.launchTest.prompts, 0);
});

test("without permission the screen asks once and says reminders are off", async (t) => {
  globalThis.launchTest.allowed = false;
  answer(raw());
  const { vm } = await open(t);
  assert.equal(globalThis.launchTest.prompts, 1);
  assert.match(vm.reminderNotice, /reminders are off/);
  assert.equal(vm.reminderBlocked, true);
});

test("a tapped reminder opens its launch, or says it is gone", async (t) => {
  answer(raw());
  let cleared = 0;
  const onHandled = () => cleared++;
  const { hook, vm } = await open(t, ID, onHandled);
  assert.equal(vm.selected.id, ID);
  assert.ok(cleared > 0);

  hook.render(OTHER, onHandled);
  const after = await settle(hook);
  assert.equal(after.selected, null);
  assert.match(after.linkNotice, /no longer/);
});
