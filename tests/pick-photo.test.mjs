import assert from "node:assert/strict";
import test from "node:test";
import { mockModule } from "./helpers/mock-modules.mjs";

const calls = [];
const state = { cameraGranted: true, canAskAgain: true };
globalThis.pickPhotoTest = { calls, state };
mockModule(
  "expo-image-picker",
  `
const { calls, state } = globalThis.pickPhotoTest;
const result = { canceled: false, assets: [{ uri: "file:///p.jpg" }] };
export const requestCameraPermissionsAsync = async () => {
  calls.push("cameraPermission");
  return { granted: state.cameraGranted, canAskAgain: state.canAskAgain };
};
export const requestMediaLibraryPermissionsAsync = async () => {
  calls.push("libraryPermission");
  return { granted: false };
};
export const launchCameraAsync = async () => (calls.push("camera"), result);
export const launchImageLibraryAsync = async () => (calls.push("library"), result);`,
);
const { pickPhoto, PhotoPermissionError } = await import("../src/core/media/pickPhoto.ts");

test("the library opens without any permission request", async () => {
  calls.length = 0;
  assert.deepEqual(await pickPhoto("library"), { uri: "file:///p.jpg" });
  assert.deepEqual(calls, ["library"]);
});

test("the camera asks for its permission first and refuses when denied", async () => {
  calls.length = 0;
  await pickPhoto("camera");
  assert.deepEqual(calls, ["cameraPermission", "camera"]);
  calls.length = 0;
  state.cameraGranted = false;
  await assert.rejects(
    pickPhoto("camera"),
    (error) => error instanceof PhotoPermissionError && !error.blocked,
  );
  assert.deepEqual(calls, ["cameraPermission"]);
});

test("a camera refusal the system will not ask about again is blocked", async () => {
  state.cameraGranted = false;
  state.canAskAgain = false;
  await assert.rejects(
    pickPhoto("camera"),
    (error) => error instanceof PhotoPermissionError && error.blocked,
  );
});
