import assert from "node:assert/strict";
import test from "node:test";

import { mockModule } from "./helpers/mock-modules.mjs";

const state = { granted: false, canAskAgain: true, grantOnRequest: false, requests: 0 };
globalThis.__orbitNotificationAccessTest = state;
mockModule(
  "expo-notifications",
  `const state = globalThis.__orbitNotificationAccessTest;
export const AndroidImportance = { HIGH: 4 };
export const IosAuthorizationStatus = { AUTHORIZED: 2, PROVISIONAL: 3, EPHEMERAL: 4 };
export const SchedulableTriggerInputTypes = { DATE: 'date', DAILY: 'daily' };
export const setNotificationHandler = () => {};
export const setNotificationChannelAsync = async () => {};
export const getPermissionsAsync = async () => ({ granted: state.granted, canAskAgain: state.canAskAgain });
export const requestPermissionsAsync = async () => {
  state.requests += 1;
  return { granted: state.grantOnRequest, canAskAgain: state.canAskAgain && state.grantOnRequest };
};
export const getAllScheduledNotificationsAsync = async () => [];
export const cancelScheduledNotificationAsync = async () => {};
export const scheduleNotificationAsync = async () => "id";`,
);
mockModule("react-native", "export const Platform = { OS: 'android' };");

const { ensureNotificationPermission, requestNotificationAccess } = await import(
  "../src/core/notifications/NotificationService.ts"
);

function reset(values) {
  Object.assign(state, { granted: false, canAskAgain: true, grantOnRequest: false, requests: 0 }, values);
}

test("already allowed: no prompt and not blocked", async () => {
  reset({ granted: true });
  assert.deepEqual(await requestNotificationAccess(), { allowed: true, blocked: false });
  assert.equal(state.requests, 0);
});

test("the prompt can still be shown: it is asked and a yes allows", async () => {
  reset({ grantOnRequest: true });
  assert.deepEqual(await requestNotificationAccess(), { allowed: true, blocked: false });
  assert.equal(state.requests, 1);
});

test("refusing the prompt leaves the system unable to ask again", async () => {
  reset();
  assert.deepEqual(await requestNotificationAccess(), { allowed: false, blocked: true });
});

test("a permission that cannot be asked again is blocked without prompting", async () => {
  reset({ canAskAgain: false });
  assert.deepEqual(await requestNotificationAccess(), { allowed: false, blocked: true });
  assert.equal(state.requests, 0);
  assert.equal(await ensureNotificationPermission(), false);
});
