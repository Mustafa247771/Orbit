const mockGetPermissions = jest.fn();
const mockRequestPermissions = jest.fn();
const mockSchedule = jest.fn();
let mockDailyPicture = true;
let mockLaunches: { id: string; name: string; net: string; precision: string }[] = [];

jest.mock("@/features/launches/model/LaunchService", () => ({
  getUpcomingLaunches: async () => ({ launches: mockLaunches }),
}));
jest.mock("expo-notifications", () => ({
  AndroidImportance: { HIGH: 4 },
  IosAuthorizationStatus: {},
  SchedulableTriggerInputTypes: { DAILY: "daily", DATE: "date" },
  setNotificationHandler: jest.fn(),
  setNotificationChannelAsync: jest.fn(),
  getPermissionsAsync: () => mockGetPermissions(),
  requestPermissionsAsync: () => mockRequestPermissions(),
  scheduleNotificationAsync: (request: unknown) => mockSchedule(request),
  cancelScheduledNotificationAsync: jest.fn(),
  getAllScheduledNotificationsAsync: async () => [],
}));
jest.mock("@/features/profile/viewmodels/ProfileProvider", () => ({
  useAccountProfile: () => ({
    profile: {
      settings: {
        leadMinutes: 10,
        notifications: { dailyPicture: mockDailyPicture, launchReminders: true },
      },
    },
  }),
}));

// A fresh module registry per test is a fresh app run (the ask happens once per run).
function openApp() {
  // "pure" registers no hooks, so it can be required inside a test.
  const { act, renderHook } =
    require("@testing-library/react-native/pure") as typeof import("@testing-library/react-native/pure");
  const { useDailyPictureReminder } =
    require("@/features/apod/viewmodels/useDailyPictureReminder") as typeof import("@/features/apod/viewmodels/useDailyPictureReminder");

  return async function openApodScreen() {
    const hook = await renderHook(() => useDailyPictureReminder());
    await act(async () => {
      for (let i = 0; i < 30; i++) await Promise.resolve();
    });
    await hook.unmount();
  };
}

function permission(granted: boolean, canAskAgain = true) {
  mockGetPermissions.mockResolvedValue({ granted, canAskAgain });
}

beforeEach(() => {
  jest.resetModules();
  jest.clearAllMocks();
  mockDailyPicture = true;
  mockLaunches = [];
  permission(false);
  mockRequestPermissions.mockImplementation(async () => {
    permission(true);
    return { granted: true, canAskAgain: true };
  });
});

it("asks, then schedules the daily picture reminder after a grant", async () => {
  await openApp()();

  expect(mockRequestPermissions).toHaveBeenCalledTimes(1);
  expect(mockSchedule).toHaveBeenCalledTimes(1);
  expect(mockSchedule).toHaveBeenCalledWith(
    expect.objectContaining({
      identifier: "orbit:notifications:daily-picture",
      trigger: expect.objectContaining({ type: "daily" }),
    }),
  );
});

it("also schedules the launch reminders that were waiting for the grant", async () => {
  const net = new Date(Date.now() + 86_400_000).toISOString();
  mockLaunches = [{ id: "a", name: "Falcon 9", net, precision: "exact" }];
  await openApp()();

  expect(mockSchedule).toHaveBeenCalledWith(
    expect.objectContaining({ identifier: "orbit:notifications:launch:a" }),
  );
});

it("does not ask when the switch is off", async () => {
  mockDailyPicture = false;
  await openApp()();

  expect(mockRequestPermissions).not.toHaveBeenCalled();
  expect(mockSchedule).not.toHaveBeenCalled();
});

it("neither asks nor schedules when already refused for good", async () => {
  permission(false, false);
  await openApp()();

  expect(mockGetPermissions).toHaveBeenCalled();
  expect(mockRequestPermissions).not.toHaveBeenCalled();
  expect(mockSchedule).not.toHaveBeenCalled();
});

it("does not ask again when the screen is opened a second time", async () => {
  mockRequestPermissions.mockResolvedValue({ granted: false, canAskAgain: true });
  const openApodScreen = openApp();
  await openApodScreen();
  await openApodScreen();

  expect(mockRequestPermissions).toHaveBeenCalledTimes(1);
  expect(mockSchedule).not.toHaveBeenCalled();
});

it("stays quiet in a build without notifications", async () => {
  mockGetPermissions.mockRejectedValue(new Error("unavailable"));
  await openApp()();

  expect(mockRequestPermissions).not.toHaveBeenCalled();
  expect(mockSchedule).not.toHaveBeenCalled();
});
