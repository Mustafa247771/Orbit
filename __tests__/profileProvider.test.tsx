import { act, renderHook } from "@testing-library/react-native";

import {
  EMPTY_ACCOUNT_PROFILE,
  PROFILE_LOAD_FAILED,
  PROFILE_SAVE_FAILED,
} from "@/features/profile/model/Profile";
import { readProfile, writeProfile } from "@/features/profile/model/ProfileRepository";
import { ProfileProvider, useAccountProfile } from "@/features/profile/viewmodels/ProfileProvider";

jest.mock("@/features/auth/viewmodels/AuthProvider", () => {
  const session = { user: { uid: "u1" } };
  return { useAuthSession: () => session };
});
jest.mock("@/features/profile/model/ProfileRepository", () => ({
  readProfile: jest.fn(),
  writeProfile: jest.fn(),
}));

const read = readProfile as jest.Mock;
const write = writeProfile as jest.Mock;
const loaded = { profile: EMPTY_ACCOUNT_PROFILE, initialized: true, notice: null };
const place = { id: "a", name: "Home", latitude: 1, longitude: 2, isDefault: true };

const mount = () => renderHook(() => useAccountProfile(), { wrapper: ProfileProvider });

beforeEach(() => {
  jest.clearAllMocks();
  read.mockResolvedValue(loaded);
});

it("takes a change back, with a message, when it could not be saved", async () => {
  write.mockRejectedValue(new Error("offline"));
  const { result } = await mount();

  let saved: boolean | undefined;
  await act(async () => {
    saved = await result.current.setLocations([place]);
  });

  expect(saved).toBe(false);
  expect(result.current.profile?.locations).toEqual([]);
  expect(result.current.error).toBe(PROFILE_SAVE_FAILED);
});

it("saves nothing after a failed load, and reload recovers", async () => {
  read.mockRejectedValueOnce(new Error("offline"));
  const { result } = await mount();

  expect(result.current.loadFailed).toBe(true);
  expect(result.current.error).toBe(PROFILE_LOAD_FAILED);
  await act(async () => {
    expect(await result.current.setLocations([place])).toBe(false);
  });
  expect(write).not.toHaveBeenCalled();

  await act(async () => result.current.reload());

  expect(result.current.loadFailed).toBe(false);
  expect(result.current.error).toBeNull();
  expect(read).toHaveBeenCalledTimes(2);
});
