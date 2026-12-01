import assert from "node:assert/strict";
import test from "node:test";
import { mountHook, flush } from "./helpers/hook-host.mjs";
import { mockModule } from "./helpers/mock-modules.mjs";

const state = {
  uid: "owner",
  coordinateCalls: 0,
  locate: null,
  saved: [],
  cancelled: false,
};
globalThis.sightingVmTest = state;
mockModule(
  "@/features/auth/viewmodels/AuthProvider",
  `export const useAuthSession = () => ({ user: { uid: globalThis.sightingVmTest.uid } });`,
);
mockModule(
  "@/core/location/location",
  `
export const getCurrentCoordinates = async () => {
  const state = globalThis.sightingVmTest;
  state.coordinateCalls++;
  return new Promise((resolve, reject) => { state.locate = { resolve, reject }; });
};
export const placeLabel = async () => "Cairo";`,
);
mockModule(
  "@/core/media/pickPhoto",
  `export const pickPhoto = async () => globalThis.sightingVmTest.cancelled ? null : { uri: "file:///photo.jpg" };`,
);
mockModule(
  "../model/LocalSightingRepository",
  `export const saveSighting = async draft => {
  globalThis.sightingVmTest.saved.push(draft);
  return { ...draft, id: "saved", photoUri: "file:///stored.jpg" };
};`,
);
const { useNewSightingViewModel } =
  await import("../src/features/sightings/viewmodels/useNewSightingViewModel.ts");

test("a picked photo shows locating, blocks duplicate GPS, and saves with its owner", async () => {
  const hook = mountHook(useNewSightingViewModel);
  let vm = hook.render();
  const choosing = vm.choosePhoto();
  await flush();
  vm = hook.render();
  assert.equal(vm.locating, true);
  assert.equal(vm.choosingPhoto, false);
  await vm.useCurrentLocation();
  assert.equal(state.coordinateCalls, 1);
  state.locate.resolve({ latitude: 30, longitude: 31 });
  await choosing;
  vm = hook.render();
  assert.equal(vm.location.cityLabel, "Cairo");
  vm.setCaption("  Nice pass  ");
  vm.setVisibility("community");
  vm = hook.render();
  const saved = await vm.save();
  assert.equal(saved.ownerUid, "owner");
  assert.equal(saved.visibility, "community");
  assert.equal(state.saved[0].caption, "Nice pass");
  vm = hook.render();
  assert.equal(vm.photoUri, null);
  assert.equal(vm.location, null);
  assert.equal(vm.busy, false);
  hook.unmount();
});

test("failed auto-location retains the new photo and requires an explicit location retry", async () => {
  const hook = mountHook(useNewSightingViewModel);
  const choosing = hook.render().takePhoto();
  await flush();
  state.locate.reject(new Error("GPS unavailable"));
  await choosing;
  let vm = hook.render();
  assert.equal(vm.photoUri, "file:///photo.jpg");
  assert.equal(vm.location, null);
  assert.equal(vm.error, "GPS unavailable");
  assert.equal(vm.busy, false);
  assert.equal(await vm.save(), null);
  vm = hook.render();
  assert.match(vm.error, /Attach your current location/);
  hook.unmount();
});

test("cancelling the picker skips GPS", async () => {
  state.cancelled = true;
  const before = state.coordinateCalls;
  const hook = mountHook(useNewSightingViewModel);
  await hook.render().choosePhoto();
  assert.equal(hook.render().photoUri, null);
  assert.equal(state.coordinateCalls, before);
  hook.unmount();
});
