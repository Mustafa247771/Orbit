import { mockModule } from "./helpers/mock-modules.mjs";
import { flush, mountHook } from "./helpers/hook-host.mjs";
import assert from "node:assert/strict";
import test from "node:test";

const world = { account: null, uploads: 0, picks: 0 };
globalThis.profileSaveTest = world;

mockModule("expo-location", "export const Accuracy = { Balanced: 3 };");
mockModule("./ProfileProvider",`export const useAccountProfile = () => globalThis.profileSaveTest.account;`);
mockModule(
  "../model/LocationService",
  `export const currentPlace = async () => ({ name: "Roof", latitude: 30, longitude: 31 });
export const searchPlaces = async () => [];`,
);
mockModule("@/features/auth/viewmodels/AuthProvider", `export const useAuthSession = () => ({ user: { uid: "u1" } });`);
mockModule(
  "@/core/media/PhotoUploader",
  `export const photoUploadAvailable = () => true;
export const uploadPhoto = async () => { globalThis.profileSaveTest.uploads++; return "https://example.test/a.jpg"; };`,
);
mockModule(
  "@/core/media/pickPhoto",
  `export class PhotoPermissionError extends Error {}
export const pickPhoto = async () => { globalThis.profileSaveTest.picks++; return { uri: "file://a.jpg" }; };`,
);

const { useLocationsViewModel } = await import("../src/features/profile/viewmodels/useLocationsViewModel.ts");
const { useManageLocations } = await import("../src/features/profile/viewmodels/useManageLocations.ts");
const { useAvatarViewModel } = await import("../src/features/profile/viewmodels/useAvatarViewModel.ts");
const { PROFILE_LOAD_FAILED, PROFILE_SAVE_FAILED } = await import("../src/features/profile/model/Profile.ts");

const home = { id: "a", name: "Home", latitude: 1, longitude: 2, isDefault: true };

function account(overrides = {}) {
  world.account = {
    profile: { locations: [home], photoUri: null },
    loadFailed: false,
    setLocations: async () => false,
    setPhotoUri: async () => true,
    ...overrides,
  };
}

test("a place that could not be saved keeps the add sheet open with the reason", async () => {
  account();
  const host = mountHook(useLocationsViewModel);
  host.render().openAdd();
  await host.render().sheet.onUseCurrentLocation();
  await host.render().sheet.onSave();

  const { sheet } = host.render();
  assert.equal(sheet.visible, true);
  assert.equal(sheet.error, PROFILE_SAVE_FAILED);
});

test("a rename that could not be saved says so inside the sheet", async () => {
  account();
  const host = mountHook(useManageLocations);
  host.render().open();
  host.render().sheet.onChangeName("a", "Desert");
  await host.render().sheet.onRename("a");

  assert.equal(host.render().sheet.error, PROFILE_SAVE_FAILED);
});

test("delete asks first, and does nothing once the sheet was closed", async () => {
  const saved = [];
  account({ setLocations: async (next) => saved.push(next) > 0 });
  const host = mountHook(useManageLocations);
  host.render().open();

  const stale = host.render().askDelete("a");
  assert.match(stale.message, /^Remove Home\?/);
  host.render().sheet.onClose();
  await stale.confirm();
  assert.equal(saved.length, 0);

  host.render().open();
  await host.render().askDelete("a").confirm();
  assert.deepEqual(saved, [[]]);
});

test("after a failed load nothing is picked, uploaded or added", async () => {
  account({ loadFailed: true });
  const avatar = mountHook(useAvatarViewModel);
  avatar.render().choosePhoto();
  await flush();
  assert.equal(avatar.render().error, PROFILE_LOAD_FAILED);
  assert.deepEqual([world.picks, world.uploads], [0, 0]);

  const places = mountHook(useLocationsViewModel);
  places.render().openAdd();
  const view = places.render();
  assert.equal(view.sheet.visible, false);
  assert.equal(view.error, PROFILE_LOAD_FAILED);
});
