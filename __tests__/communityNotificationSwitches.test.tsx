import { act, fireEvent, render, screen } from "@testing-library/react-native";

import { requestNotificationAccess } from "@/core/notifications/NotificationService";
import { NotificationsSection } from "@/features/profile/components/NotificationsSection";
import { DEFAULT_ACCOUNT_SETTINGS } from "@/features/profile/model/Profile";
import {
  LEAD_TIME_SEGMENTS,
  notificationRows,
  OBSERVATION_MODE_SEGMENTS,
} from "@/features/profile/viewmodels/profileViews";
import { useNotificationSettings } from "@/features/profile/viewmodels/useNotificationSettings";

const mockUpdateSettings = jest.fn();
let mockNotifications = { ...DEFAULT_ACCOUNT_SETTINGS.notifications };

jest.mock("@/features/profile/viewmodels/ProfileProvider", () => ({
  useAccountProfile: () => ({
    profile: { settings: { notifications: mockNotifications } },
    updateSettings: mockUpdateSettings,
  }),
}));
jest.mock("@/core/notifications/NotificationService", () => ({
  requestNotificationAccess: jest.fn(),
}));

const SWITCHES = [
  ["communityLikes", "Likes on my sightings", "When someone stars one of your sightings."],
  [
    "communityComments",
    "Comments on my sightings",
    "When someone comments on one of your sightings.",
  ],
  ["communityFollows", "New followers", "When someone starts following you."],
] as const;

// The same wiring as the Profile screen, without the rest of the page.
function Harness() {
  const { settings, toggle, error, errorBlocked } = useNotificationSettings();
  return (
    <NotificationsSection
      switches={notificationRows(settings)}
      onToggle={toggle}
      error={error}
      errorBlocked={errorBlocked}
      leadTime="15"
      leadTimeOptions={LEAD_TIME_SEGMENTS}
      onChangeLeadTime={jest.fn()}
      observationMode="naked-eye"
      observationModeOptions={OBSERVATION_MODE_SEGMENTS}
      onChangeObservationMode={jest.fn()}
    />
  );
}

beforeEach(() => {
  jest.clearAllMocks();
  mockNotifications = { ...DEFAULT_ACCOUNT_SETTINGS.notifications };
  (requestNotificationAccess as jest.Mock).mockResolvedValue({ allowed: true, blocked: false });
});

describe("community switches in Profile", () => {
  it("lists the three switches with their hints, all on by default", async () => {
    await render(<Harness />);

    for (const [, label, hint] of SWITCHES) {
      expect(screen.getByText(hint)).toBeTruthy();
      expect(screen.getByRole("switch", { name: label })).toBeTruthy();
      expect(screen.getByRole("switch", { name: label })).toBeChecked();
    }
  });

  it.each(SWITCHES)("%s turns off from its switch without asking for permission", async (key, label) => {
    await render(<Harness />);

    await fireEvent.press(screen.getByRole("switch", { name: label }));

    expect(mockUpdateSettings).toHaveBeenCalledTimes(1);
    expect(mockUpdateSettings).toHaveBeenCalledWith({ notifications: { [key]: false } });
    expect(requestNotificationAccess).not.toHaveBeenCalled();
  });

  it.each(SWITCHES)("%s turns on after the permission check", async (key, label) => {
    mockNotifications = { ...DEFAULT_ACCOUNT_SETTINGS.notifications, [key]: false };
    await render(<Harness />);

    await act(async () => fireEvent.press(screen.getByRole("switch", { name: label })));

    expect(requestNotificationAccess).toHaveBeenCalledTimes(1);
    expect(mockUpdateSettings).toHaveBeenCalledWith({ notifications: { [key]: true } });
  });

  // The choice belongs to the account, so one phone's refusal must not turn it off elsewhere.
  it("saves the choice, with a message, when this phone refuses notifications", async () => {
    mockNotifications = { ...DEFAULT_ACCOUNT_SETTINGS.notifications, communityLikes: false };
    (requestNotificationAccess as jest.Mock).mockResolvedValue({ allowed: false, blocked: true });
    await render(<Harness />);

    await act(async () =>
      fireEvent.press(screen.getByRole("switch", { name: "Likes on my sightings" })),
    );

    expect(mockUpdateSettings).toHaveBeenCalledWith({ notifications: { communityLikes: true } });
    expect(screen.getByText(/Notifications are turned off for Orbit/)).toBeTruthy();
  });

  it("leaves the other switches alone", async () => {
    await render(<Harness />);

    await fireEvent.press(screen.getByRole("switch", { name: "New followers" }));

    expect(Object.keys(mockUpdateSettings.mock.calls[0][0].notifications)).toEqual([
      "communityFollows",
    ]);
  });
});
