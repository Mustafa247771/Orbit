import { act, renderHook } from "@testing-library/react-native";
import { getPermissionsAsync, requestPermissionsAsync, scheduleNotificationAsync } from "expo-notifications";

import { AchievementsProvider, useAchievements } from "@/features/achievements/viewmodels/AchievementsProvider";

const ZERO = { sightings: 0, issSightings: 0, nightSightings: 0, apodFavorites: 0, posts: 0, trackedSatellites: 0 };
let mockDoc: { earned: Record<string, string>; stats: typeof ZERO };
let mockBadgeSwitch = true;

jest.mock("expo-router", () => ({ usePathname: () => "/" }));
jest.mock("expo-notifications", () => ({
  AndroidImportance: { HIGH: 4 },
  IosAuthorizationStatus: {},
  SchedulableTriggerInputTypes: {},
  setNotificationHandler: jest.fn(),
  setNotificationChannelAsync: jest.fn(),
  getPermissionsAsync: jest.fn(),
  requestPermissionsAsync: jest.fn(),
  scheduleNotificationAsync: jest.fn(),
}));
jest.mock("@/features/auth/viewmodels/AuthProvider", () => ({ useAuthSession: () => ({ user: { uid: "me" } }) }));
jest.mock("@/features/profile/viewmodels/ProfileProvider", () => ({
  useAccountProfile: () => ({ profile: { settings: { notifications: { badges: mockBadgeSwitch } } } }),
}));
jest.mock("@/features/achievements/model/AchievementRepository", () => ({
  readAchievements: async () => ({ initialized: true, value: mockDoc }),
  writeAchievements: async (_uid: string, value: typeof mockDoc) => {
    mockDoc = value;
  },
}));
jest.mock("@/features/achievements/model/achievementStats", () => ({
  loadAchievementStats: async () => ({ stats: { ...ZERO, sightings: 1 }, complete: true }),
}));

const flush = () =>
  act(async () => {
    for (let i = 0; i < 30; i++) await Promise.resolve();
  });
const mount = async () => {
  const hook = await renderHook(() => useAchievements(), { wrapper: AchievementsProvider });
  await flush();
  return hook;
};

beforeEach(() => {
  jest.clearAllMocks();
  mockDoc = { earned: {}, stats: ZERO };
  mockBadgeSwitch = true;
  (getPermissionsAsync as jest.Mock).mockResolvedValue({ granted: true, canAskAgain: true });
});

it("announces a first earned badge once, linking to Achievements", async () => {
  const { result, unmount } = await mount();
  await act(async () => result.current.refresh());
  await flush();

  expect(scheduleNotificationAsync).toHaveBeenCalledTimes(1);
  expect(scheduleNotificationAsync).toHaveBeenCalledWith(
    expect.objectContaining({
      content: expect.objectContaining({
        title: "Badge earned: First Light",
        data: { href: "/achievements" },
      }),
    }),
  );
  expect(requestPermissionsAsync).not.toHaveBeenCalled();
  await unmount();
});

it("asks for permission when a badge is earned and then announces it", async () => {
  (getPermissionsAsync as jest.Mock).mockResolvedValue({ granted: false, canAskAgain: true });
  (requestPermissionsAsync as jest.Mock).mockResolvedValue({ granted: true, canAskAgain: true });
  const { unmount } = await mount();

  expect(requestPermissionsAsync).toHaveBeenCalledTimes(1);
  expect(scheduleNotificationAsync).toHaveBeenCalledTimes(1);
  await unmount();
});

it("does not ask or announce when refused for good or switched off", async () => {
  (getPermissionsAsync as jest.Mock).mockResolvedValue({ granted: false, canAskAgain: false });
  const refused = await mount();
  expect(requestPermissionsAsync).not.toHaveBeenCalled();
  expect(scheduleNotificationAsync).not.toHaveBeenCalled();
  await refused.unmount();

  mockDoc = { earned: {}, stats: ZERO };
  mockBadgeSwitch = false;
  (getPermissionsAsync as jest.Mock).mockResolvedValue({ granted: false, canAskAgain: true });
  const off = await mount();
  expect(requestPermissionsAsync).not.toHaveBeenCalled();
  expect(scheduleNotificationAsync).not.toHaveBeenCalled();
  await off.unmount();
});
