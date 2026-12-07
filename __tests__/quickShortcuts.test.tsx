import {
  act,
  fireEvent,
  render,
  renderHook,
  screen,
} from "@testing-library/react-native";
import { selectionAsync } from "expo-haptics";

import { updateDevicePreferences } from "@/core/preferences";
import { AppSection } from "@/features/profile/components/AppSection";
import { QuickShortcuts } from "@/features/shortcuts/components/QuickShortcuts";
import { RootQuickShortcuts } from "@/features/shortcuts/components/RootQuickShortcuts";
import { useQuickShortcuts } from "@/features/shortcuts/viewmodels/useQuickShortcuts";

const mockPush = jest.fn();
const mockSetParams = jest.fn();
let mockSignedIn = false;
let mockPath = "/earth";

jest.mock("expo-router", () => ({
  router: {
    push: (...args: unknown[]) => mockPush(...args),
    setParams: (...args: unknown[]) => mockSetParams(...args),
  },
  usePathname: () => mockPath,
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

jest.mock("@/viewmodels/useReduceMotion", () => ({
  useReduceMotion: () => true,
}));

const ROWS = [
  "Background music",
  "Sound effects",
  "Units",
  "Haptics",
  "Reduce motion",
];

const rowsShown = () => ROWS.every((row) => screen.queryByText(row) !== null);
const sheetClosed = () => screen.queryByText("Background music") === null;
const settingsButton = () => screen.queryByRole("button", { name: "Settings" });
const cameraButton = () =>
  screen.queryByRole("button", { name: /sighting/ });

beforeEach(() => {
  updateDevicePreferences({
    music: true,
    soundEffects: true,
    units: "metric",
    haptics: true,
    reduceMotion: false,
  });
  jest.clearAllMocks();
  mockSignedIn = true;
  mockPath = "/earth";
});

describe("camera shortcut", () => {
  it("buzzes, then opens the sighting form when signed in", async () => {
    await render(<QuickShortcuts level="menu" />);

    await fireEvent.press(screen.getByRole("button", { name: "Log a sighting" }));

    expect(mockPush).toHaveBeenCalledTimes(1);
    expect(mockPush).toHaveBeenCalledWith("/sightings/new");
    expect(selectionAsync).toHaveBeenCalledTimes(1);
    expect(
      (selectionAsync as jest.Mock).mock.invocationCallOrder[0],
    ).toBeLessThan(mockPush.mock.invocationCallOrder[0]);
  });

  it("sends a guest to log in instead of the account-only form", async () => {
    mockSignedIn = false;
    await render(<QuickShortcuts level="login" />);

    await fireEvent.press(
      screen.getByRole("button", { name: "Log in to log a sighting" }),
    );

    expect(mockPush).toHaveBeenCalledTimes(1);
    expect(mockPush).toHaveBeenCalledWith("/login");
  });

  it("on the sighting form asks it for a photo instead of opening a second copy", async () => {
    mockPath = "/sightings/new";
    await render(<QuickShortcuts level="plain" />);

    await fireEvent.press(screen.getByRole("button", { name: "Log a sighting" }));

    expect(mockPush).not.toHaveBeenCalled();
    expect(mockSetParams).toHaveBeenCalledWith({ capture: expect.any(String) });
  });

  it("can leave the camera out where a screen has its own", async () => {
    await render(<QuickShortcuts level="plain" showCamera={false} />);

    expect(settingsButton()).toBeTruthy();
    expect(cameraButton()).toBeNull();
  });
});

describe("the shortcut hook", () => {
  it("opens the login screen for a guest and the sighting form once signed in", async () => {
    mockSignedIn = false;
    const guest = await renderHook(() => useQuickShortcuts());
    await act(async () => guest.result.current.openCamera());
    expect(mockPush).toHaveBeenLastCalledWith("/login");

    mockSignedIn = true;
    const member = await renderHook(() => useQuickShortcuts());
    await act(async () => member.result.current.openCamera());
    expect(mockPush).toHaveBeenLastCalledWith("/sightings/new");
    expect(mockPush).toHaveBeenCalledTimes(2);
  });

  it.each([
    [true, true],
    [false, false],
  ])("signed in %s offers the profile link: %s", async (signedIn, offered) => {
    mockSignedIn = signedIn;
    const { result } = await renderHook(() => useQuickShortcuts());

    expect(result.current.showProfile).toBe(offered);
  });
});

describe("settings shortcut", () => {
  it("opens the sheet with every device setting, and a toggle changes the preference", async () => {
    await render(<QuickShortcuts level="menu" />);
    expect(sheetClosed()).toBe(true);

    await fireEvent.press(screen.getByRole("button", { name: "Settings" }));

    expect(rowsShown()).toBe(true);
    expect(selectionAsync).toHaveBeenCalledTimes(1);

    await fireEvent.press(screen.getByRole("switch", { name: "Haptics" }));

    expect(updateDevicePreferences).toHaveBeenCalledWith({ haptics: false });
  });

  it("closes from the close button", async () => {
    await render(<QuickShortcuts level="menu" />);
    await fireEvent.press(screen.getByRole("button", { name: "Settings" }));

    await fireEvent.press(
      screen.getByRole("button", { name: "Close settings" }),
    );

    expect(sheetClosed()).toBe(true);
  });

  it("gives guests the same settings but no profile link", async () => {
    mockSignedIn = false;
    await render(<QuickShortcuts level="login" />);

    await fireEvent.press(screen.getByRole("button", { name: "Settings" }));

    expect(rowsShown()).toBe(true);
    expect(screen.queryByText("Open profile")).toBeNull();
    await fireEvent.press(screen.getByRole("switch", { name: "Sound effects" }));
    expect(updateDevicePreferences).toHaveBeenCalledWith({
      soundEffects: false,
    });
  });

  it("opens the profile for a signed-in user and closes the sheet", async () => {
    await render(<QuickShortcuts level="menu" />);
    await fireEvent.press(screen.getByRole("button", { name: "Settings" }));

    await fireEvent.press(screen.getByText("Open profile"));

    expect(mockPush).toHaveBeenCalledWith("/profile");
    expect(sheetClosed()).toBe(true);
  });

  it("closes when the user signs out, and stays closed after signing back in", async () => {
    const view = await render(<QuickShortcuts level="menu" />);
    await fireEvent.press(screen.getByRole("button", { name: "Settings" }));
    expect(rowsShown()).toBe(true);

    mockSignedIn = false;
    await view.rerender(<QuickShortcuts level="menu" />);
    expect(sheetClosed()).toBe(true);

    mockSignedIn = true;
    await view.rerender(<QuickShortcuts level="menu" />);
    expect(sheetClosed()).toBe(true);
  });
});

describe("hiding the shortcuts", () => {
  it("hides both buttons and ignores taps while hidden", async () => {
    await render(<QuickShortcuts level="menu" hidden />);

    expect(settingsButton()).toBeNull();
    expect(cameraButton()).toBeNull();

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

  it("shows both buttons when nothing hides them", async () => {
    mockSignedIn = false;
    await render(<QuickShortcuts level="login" />);

    expect(settingsButton()).toBeTruthy();
    expect(
      screen.getByRole("button", { name: "Log in to log a sighting" }),
    ).toBeTruthy();
  });
});

describe("on every screen, through the root host", () => {
  it.each([
    "/launches",
    "/spaceflight",
    "/apod",
    "/achievements",
    "/sightings",
    "/sightings/new",
    "/passes/25544",
    "/sky-finder/25544",
  ])("shows settings and the camera on %s", async (path) => {
    mockPath = path;
    await render(<RootQuickShortcuts />);

    expect(settingsButton()).toBeTruthy();
    expect(cameraButton()).toBeTruthy();
  });

  it("keeps Settings on Community, where Log sighting is already in that corner", async () => {
    mockPath = "/community";
    await render(<RootQuickShortcuts />);

    expect(settingsButton()).toBeTruthy();
    expect(cameraButton()).toBeNull();
  });

  it("leaves Settings out of Profile, which lists the same settings, and keeps the camera", async () => {
    mockPath = "/profile";
    await render(<RootQuickShortcuts />);

    expect(settingsButton()).toBeNull();
    expect(cameraButton()).toBeTruthy();
  });

  it.each(["/earth", "/", "/login"])(
    "draws nothing on %s",
    async (path) => {
      mockPath = path;
      await render(<RootQuickShortcuts />);

      expect(settingsButton()).toBeNull();
      expect(cameraButton()).toBeNull();
    },
  );

  it("opens the same settings sheet from another screen", async () => {
    mockPath = "/launches";
    await render(<RootQuickShortcuts />);

    await fireEvent.press(screen.getByRole("button", { name: "Settings" }));

    expect(rowsShown()).toBe(true);
    expect(screen.getByText("Open profile")).toBeTruthy();
  });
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
