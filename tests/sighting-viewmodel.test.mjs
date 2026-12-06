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
  "@/features/profile/viewmodels/ProfileProvider",
  `export const useAccountProfile = () => ({ profile: globalThis.sightingVmTest.profile ?? null });`,
);
mockModule(
  "../model/trackedSatellites",
  `export const trackedSatellites = async () => [{ id: "20580", name: "HST" }];`,
);
mockModule(
  "@/core/media/pickPhoto",
  `export const pickPhoto = async () => globalThis.sightingVmTest.cancelled ? null : { uri: "file:///photo.jpg", exif: globalThis.sightingVmTest.exif };`,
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
  const choosing = vm.takePhoto();
  await flush();
  vm = hook.render();
  assert.equal(vm.locating, true);
  assert.equal(vm.takingPhoto, false);
  await vm.attachCurrentLocation();
  assert.equal(state.coordinateCalls, 1);
  state.locate.resolve({ latitude: 30, longitude: 31 });
  await choosing;
  vm = hook.render();
  assert.equal(vm.locationRow.label, "Cairo");
  vm.setCaption("  Nice pass  ");
  vm.setVisibility("community");
  vm = hook.render();
  const alert = await vm.save();
  assert.equal(alert.title, "Sighting saved");
  assert.equal(state.saved[0].ownerUid, "owner");
  assert.equal(state.saved[0].visibility, "community");
  assert.equal(state.saved[0].caption, "Nice pass");
  vm = hook.render();
  assert.equal(vm.photoUri, null);
  assert.equal(vm.hasLocation, false);
  assert.equal(vm.busy, false);
  hook.unmount();
});

test("failed auto-location keeps the photo, which can be saved without a place", async () => {
  const hook = mountHook(useNewSightingViewModel);
  const choosing = hook.render().takePhoto();
  await flush();
  state.locate.reject(new Error("GPS unavailable"));
  await choosing;
  let vm = hook.render();
  assert.equal(vm.photoUri, "file:///photo.jpg");
  assert.equal(vm.hasLocation, false);
  assert.equal(vm.error, "GPS unavailable");
  assert.equal(vm.busy, false);
  assert.ok(await vm.save());
  assert.equal(state.saved.at(-1).location, null);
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

const places = [{ id: "home", name: "12 Long Street", latitude: 31, longitude: 32 }];

test("a late GPS answer does not replace a saved place chosen meanwhile", async () => {
  state.cancelled = false;
  state.profile = { locations: places, settings: { sightingVisibility: "private" } };
  const hook = mountHook(useNewSightingViewModel);
  const taking = hook.render().takePhoto();
  await flush();
  const gps = state.locate;
  await hook.render().attachSavedPlace("home");
  // The old GPS request is still pending; it must not keep Save locked.
  assert.equal(hook.render().locating, false);
  assert.equal(hook.render().saveDisabled, false);
  gps.resolve({ latitude: 1, longitude: 2 });
  await taking;
  const vm = hook.render();
  assert.equal(vm.savedPlaceId, "home");
  await vm.save();
  assert.deepEqual(state.saved.at(-1).location, { latitude: 31, longitude: 32, cityLabel: "Cairo" });
  hook.unmount();
});

test("a library photo keeps its own time and is not given the current place", async () => {
  state.exif = { DateTimeOriginal: "2026:03:04 21:15:00" };
  const before = state.coordinateCalls;
  const hook = mountHook(useNewSightingViewModel);
  await hook.render().choosePhoto();
  let vm = hook.render();
  assert.equal(state.coordinateCalls, before);
  assert.equal(vm.hasLocation, false);
  assert.equal(vm.observedValue, "2026-03-04 21:15");
  vm.setObservedValue("2999-01-01 10:00");
  vm = hook.render();
  assert.equal(await vm.save(), null);
  assert.match(hook.render().observedError, /future/);
  hook.render().setObservedValue("2026-03-04 22:00");
  assert.ok(await hook.render().save());
  assert.equal(state.saved.at(-1).observedAt, new Date(2026, 2, 4, 22, 0).toISOString());
  state.exif = undefined;
  hook.unmount();
});

test("the Profile default applies even when the profile arrives after opening", () => {
  state.profile = null;
  const hook = mountHook(useNewSightingViewModel);
  assert.equal(hook.render().visibility, "private");
  state.profile = { locations: [], settings: { sightingVisibility: "community" } };
  assert.equal(hook.render().visibility, "community");
  hook.unmount();
});

test("other objects need a name, and tracked satellites bring their own", async () => {
  const hook = mountHook(useNewSightingViewModel);
  await hook.render().choosePhoto();
  hook.render().setKind("other");
  assert.equal(await hook.render().save(), null);
  assert.match(hook.render().nameError, /name/i);
  hook.render().setKind("satellite");
  await flush();
  hook.render().chooseSatellite("20580");
  assert.equal(hook.render().nameLabel, null);
  await hook.render().save();
  assert.equal(state.saved.at(-1).objectId, "20580");
  assert.equal(state.saved.at(-1).objectName, "HST");
  hook.unmount();
});
