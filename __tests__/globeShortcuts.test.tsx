import {
  act,
  fireEvent,
  render,
  renderHook,
  screen,
} from "@testing-library/react-native";
import { selectionAsync } from "expo-haptics";

import { updateDevicePreferences } from "@/core/preferences";
import { QuickActions } from "@/features/globe/components/QuickActions";
import { QuickSettingsSheet } from "@/features/globe/components/QuickSettingsSheet";
import { useGlobeMenu } from "@/features/globe/viewmodels/useGlobeMenu";
import { useGlobeShortcuts } from "@/features/globe/viewmodels/useGlobeShortcuts";
import { AppSection } from "@/features/profile/components/AppSection";

const mockPush = jest.fn();
let mockSignedIn = false;

jest.mock("expo-router", () => ({
  router: { push: (...args: unknown[]) => mockPush(...args) },
}));

jest.mock("@/features/auth/viewmodels/AuthProvider", () => ({
  useAuthSession: () => ({ canAccessAccount: mockSignedIn }),
}));

jest.mock("@/core/preferences", () => {
  const actual = jest.requireActual("@/core/preferences");
  return {
    ...actual,
    updateDevicePreferences: jest.fn(actual.updateDevicePreferences),
  };
});

const ROWS = [
  "Background music",
  "Sound effects",
  "Units",
  "Haptics",
  "Reduce motion",
];

const openLogin = jest.fn();

type HarnessProps = {
  signedIn: boolean;
  menuOpen?: boolean;
  hasSelection?: boolean;
};

// The same wiring as EarthScreen, without the 3D canvas.
function Harness({
  signedIn,
  menuOpen = false,
  hasSelection = false,
}: HarnessProps) {
  const shortcuts = useGlobeShortcuts({
    signedIn,
    menuOpen,
    hasSelection,
    openLogin,
  });

  return (
    <>
      <QuickActions
        hidden={shortcuts.quickActionsHidden}
        reduceMotion
        signedIn={signedIn}
        onCamera={shortcuts.openCamera}
        onSettings={shortcuts.openSettings}
      />
      <QuickSettingsSheet
        visible={shortcuts.settingsOpen}
        showProfile={signedIn}
        onClose={shortcuts.closeSettings}
        onOpenProfile={shortcuts.openProfile}
      />
    </>
  );
}

const rowsShown = () => ROWS.every((row) => screen.queryByText(row) !== null);
const sheetClosed = () => screen.queryByText("Background music") === null;

beforeEach(() => {
  updateDevicePreferences({
    music: true,
    soundEffects: true,
    units: "metric",
    haptics: true,
    reduceMotion: false,
  });
  jest.clearAllMocks();
});

describe("camera shortcut", () => {
  it("buzzes, then opens the sighting form when signed in", async () => {
    await render(<Harness signedIn />);

    await fireEvent.press(screen.getByRole("button", { name: "Log a sighting" }));

    expect(mockPush).toHaveBeenCalledTimes(1);
    expect(mockPush).toHaveBeenCalledWith("/sightings/new");
    expect(selectionAsync).toHaveBeenCalledTimes(1);
    expect(
      (selectionAsync as jest.Mock).mock.invocationCallOrder[0],
    ).toBeLessThan(mockPush.mock.invocationCallOrder[0]);
    expect(openLogin).not.toHaveBeenCalled();
  });

  it("sends a guest to log in instead of the account-only form", async () => {
    await render(<Harness signedIn={false} />);

    await fireEvent.press(
      screen.getByRole("button", { name: "Log in to log a sighting" }),
    );

    expect(openLogin).toHaveBeenCalledTimes(1);
    expect(mockPush).not.toHaveBeenCalled();
  });
});

describe("camera shortcut wired to the real menu hook", () => {
  const wired = () =>
    renderHook(() => {
      const menu = useGlobeMenu();
      return useGlobeShortcuts({
        signedIn: menu.canAccessMenu,
        menuOpen: menu.menuOpen,
        hasSelection: false,
        openLogin: menu.openLogin,
      });
    });

  it("opens the login screen for a guest", async () => {
    mockSignedIn = false;
    const { result } = await wired();

    await act(async () => result.current.openCamera());

    expect(mockPush).toHaveBeenCalledTimes(1);
    expect(mockPush).toHaveBeenCalledWith("./login");
  });

  it("opens the sighting form once signed in", async () => {
    mockSignedIn = true;
    const { result } = await wired();

    await act(async () => result.current.openCamera());

    expect(mockPush).toHaveBeenCalledTimes(1);
    expect(mockPush).toHaveBeenCalledWith("/sightings/new");
  });
});

describe("settings shortcut", () => {
  it("opens the sheet with every device setting, and a toggle changes the preference", async () => {
    await render(<Harness signedIn />);
    expect(sheetClosed()).toBe(true);

    await fireEvent.press(screen.getByRole("button", { name: "Settings" }));

    expect(rowsShown()).toBe(true);
    expect(selectionAsync).toHaveBeenCalledTimes(1);

    await fireEvent.press(screen.getByRole("switch", { name: "Haptics" }));

    expect(updateDevicePreferences).toHaveBeenCalledWith({ haptics: false });
  });

  it("closes from the close button", async () => {
    await render(<Harness signedIn />);
    await fireEvent.press(screen.getByRole("button", { name: "Settings" }));

    await fireEvent.press(
      screen.getByRole("button", { name: "Close settings" }),
    );

    expect(sheetClosed()).toBe(true);
  });

  it("gives guests the same settings but no profile link", async () => {
    await render(<Harness signedIn={false} />);

    await fireEvent.press(screen.getByRole("button", { name: "Settings" }));

    expect(rowsShown()).toBe(true);
    expect(screen.queryByText("Open profile")).toBeNull();
    await fireEvent.press(screen.getByRole("switch", { name: "Sound effects" }));
    expect(updateDevicePreferences).toHaveBeenCalledWith({
      soundEffects: false,
    });
  });

  it("opens the profile for a signed-in user and closes the sheet", async () => {
    await render(<Harness signedIn />);
    await fireEvent.press(screen.getByRole("button", { name: "Settings" }));

    await fireEvent.press(screen.getByText("Open profile"));

    expect(mockPush).toHaveBeenCalledWith("/profile");
    expect(sheetClosed()).toBe(true);
  });

  it("closes when the user signs out, and stays closed after signing back in", async () => {
    const view = await render(<Harness signedIn />);
    await fireEvent.press(screen.getByRole("button", { name: "Settings" }));
    expect(rowsShown()).toBe(true);

    await view.rerender(<Harness signedIn={false} />);
    expect(sheetClosed()).toBe(true);

    await view.rerender(<Harness signedIn />);
    expect(sheetClosed()).toBe(true);
  });
});

describe("hiding the shortcuts", () => {
  it.each([
    ["a satellite is selected", { hasSelection: true }],
    ["the star menu is open", { menuOpen: true }],
  ])("hides both buttons and ignores taps while %s", async (_when, state) => {
    await render(<Harness signedIn {...state} />);

    expect(screen.queryByRole("button", { name: "Settings" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Log a sighting" })).toBeNull();

    await fireEvent.press(
      screen.getByLabelText("Settings", { includeHiddenElements: true }),
    );
    await fireEvent.press(
      screen.getByLabelText("Log a sighting", { includeHiddenElements: true }),
    );

    expect(sheetClosed()).toBe(true);
    expect(mockPush).not.toHaveBeenCalled();
    expect(selectionAsync).not.toHaveBeenCalled();
  });

  it("shows both buttons when nothing is selected and the menu is closed", async () => {
    await render(<Harness signedIn={false} />);

    expect(screen.getByRole("button", { name: "Settings" })).toBeTruthy();
    expect(
      screen.getByRole("button", { name: "Log in to log a sighting" }),
    ).toBeTruthy();
  });

  it.each([
    [false, false, false],
    [true, false, true],
    [false, true, true],
    [true, true, true],
  ])(
    "hasSelection %s, menuOpen %s hides: %s",
    async (hasSelection, menuOpen, hidden) => {
      const { result } = await renderHook(() =>
        useGlobeShortcuts({ signedIn: true, menuOpen, hasSelection, openLogin }),
      );

      expect(result.current.quickActionsHidden).toBe(hidden);
    },
  );
});

describe("the sheet's rows in Profile", () => {
  it("shows the same rows under the App heading and writes the same preferences", async () => {
    await render(<AppSection />);

    expect(screen.getByText("App")).toBeTruthy();
    expect(rowsShown()).toBe(true);

    await act(async () =>
      fireEvent.press(screen.getByRole("switch", { name: "Background music" })),
    );

    expect(updateDevicePreferences).toHaveBeenCalledWith({ music: false });
  });
});
