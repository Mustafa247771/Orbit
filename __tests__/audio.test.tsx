import { act, render, waitFor } from "@testing-library/react-native";
import { AppState, type AppStateStatus } from "react-native";

import { AudioHost } from "@/components/AudioHost";
import { initAudio, playSound, setMusicPlaying } from "@/core/audio/player";

type MockPlayer = {
  volume: number;
  loop: boolean;
  isLoaded: boolean;
  play: jest.Mock;
  pause: jest.Mock;
  release: jest.Mock;
  seekTo: jest.Mock;
  listeners: Set<(status: { error: string | null }) => void>;
};

const mockPlayers: MockPlayer[] = [];
const mockSetAudioMode = jest.fn();
const mockPreferences = { music: true, soundEffects: true, loaded: true };

jest.mock("expo-audio", () => ({
  createAudioPlayer: jest.fn(() => {
    const player: MockPlayer & { addListener: jest.Mock } = {
      volume: 1,
      loop: false,
      isLoaded: false,
      play: jest.fn(),
      pause: jest.fn(),
      release: jest.fn(),
      seekTo: jest.fn(() => Promise.resolve()),
      listeners: new Set(),
      addListener: jest.fn((_event: string, listener: (status: { error: string | null }) => void) => {
        player.listeners.add(listener);
        return { remove: () => player.listeners.delete(listener) };
      }),
    };
    mockPlayers.push(player);
    return player;
  }),
  setAudioModeAsync: (mode: unknown) => mockSetAudioMode(mode),
}));

jest.mock("@/core/preferences", () => ({
  getDevicePreferences: () => mockPreferences,
}));

jest.mock("@/viewmodels/useDevicePreferences", () => ({
  useDevicePreferences: () => mockPreferences,
  usePreferencesLoaded: () => mockPreferences.loaded,
}));

const swoosh = () => mockPlayers.find((player) => !player.loop)!;
const ambient = () => mockPlayers.find((player) => player.loop)!;

let appState: AppStateStatus = "active";
let appStateChanged: () => void = () => undefined;
let warn: jest.SpyInstance;

beforeEach(() => {
  mockPlayers.length = 0;
  mockPreferences.music = true;
  mockPreferences.soundEffects = true;
  mockPreferences.loaded = true;
  mockSetAudioMode.mockReset().mockResolvedValue(undefined);

  appState = "active";
  Object.defineProperty(AppState, "currentState", { get: () => appState, configurable: true });
  (AppState.addEventListener as jest.Mock).mockImplementation((_type: string, onChange: () => void) => {
    appStateChanged = onChange;
    return { remove: jest.fn() };
  });

  warn = jest.spyOn(console, "warn").mockImplementation(() => undefined);
});

afterEach(() => warn.mockRestore());

describe("sound effects", () => {
  let release: () => void;
  beforeEach(() => {
    release = initAudio();
  });
  afterEach(() => release());

  it("plays from the start when the setting is on", async () => {
    playSound("menuSwoosh");

    await waitFor(() => expect(swoosh().play).toHaveBeenCalledTimes(1));
    expect(swoosh().seekTo).toHaveBeenCalledWith(0);
  });

  it("does nothing when the setting is off", async () => {
    mockPreferences.soundEffects = false;

    playSound("menuSwoosh");
    await act(async () => undefined);

    expect(swoosh().seekTo).not.toHaveBeenCalled();
    expect(swoosh().play).not.toHaveBeenCalled();
  });

  it("plays every tap, even though the player reads as not loaded after a sound has ended", async () => {
    swoosh().isLoaded = false;

    playSound("menuSwoosh");
    await waitFor(() => expect(swoosh().play).toHaveBeenCalledTimes(1));
    playSound("menuSwoosh");
    await waitFor(() => expect(swoosh().play).toHaveBeenCalledTimes(2));

    expect(swoosh().seekTo).toHaveBeenCalledTimes(2);
  });

  it("warns in development when the player rejects, and does not throw", async () => {
    swoosh().seekTo.mockRejectedValueOnce(new Error("player released"));

    expect(() => playSound("menuSwoosh")).not.toThrow();

    await waitFor(() => expect(warn).toHaveBeenCalledWith(expect.stringContaining("failed to start"), expect.any(Error)));
    expect(swoosh().play).not.toHaveBeenCalled();
  });

  it("warns with the native error when the sound fails to load", () => {
    swoosh().listeners.forEach((listener) => listener({ error: "Source error" }));

    expect(warn).toHaveBeenCalledWith(expect.stringContaining("failed to play"), "Source error");
  });

  it("stays quiet for status updates without an error", () => {
    swoosh().listeners.forEach((listener) => listener({ error: null }));

    expect(warn).not.toHaveBeenCalled();
  });
});

describe("before and after the players exist", () => {
  it("playSound is a harmless no-op before initAudio", async () => {
    expect(() => playSound("menuSwoosh")).not.toThrow();
    await act(async () => undefined);

    expect(mockPlayers).toHaveLength(0);
    expect(warn).not.toHaveBeenCalled();
  });

  it("setMusicPlaying is a harmless no-op before initAudio", () => {
    expect(() => setMusicPlaying(true)).not.toThrow();
    expect(() => setMusicPlaying(false)).not.toThrow();
  });

  it("creates a looping quiet ambient player and a one-shot effect player, and releases both", () => {
    const release = initAudio();

    expect(mockPlayers).toHaveLength(2);
    expect(ambient().loop).toBe(true);
    expect(swoosh().loop).toBe(false);
    expect(ambient().volume).toBeGreaterThan(0);
    expect(ambient().volume).toBeLessThan(1);

    release();

    for (const player of mockPlayers) {
      expect(player.release).toHaveBeenCalledTimes(1);
      expect(player.listeners.size).toBe(0);
    }
    expect(() => playSound("menuSwoosh")).not.toThrow();
    expect(swoosh().seekTo).not.toHaveBeenCalled();
  });
});

describe("AudioHost music", () => {
  it("sets the audio mode, keeping silent mode on purpose", async () => {
    await render(<AudioHost />);

    await waitFor(() => expect(mockSetAudioMode).toHaveBeenCalledTimes(1));
    expect(mockSetAudioMode).toHaveBeenCalledWith({
      playsInSilentMode: false,
      interruptionMode: "mixWithOthers",
      shouldPlayInBackground: false,
    });
  });

  it("starts the music once the preferences and the audio mode are ready", async () => {
    await render(<AudioHost />);

    await waitFor(() => expect(ambient().play).toHaveBeenCalledTimes(1));
    expect(swoosh().play).not.toHaveBeenCalled();
  });

  it("waits for the saved preferences before acting on the defaults", async () => {
    mockPreferences.loaded = false;
    const view = await render(<AudioHost />);
    await waitFor(() => expect(mockSetAudioMode).toHaveBeenCalled());
    await act(async () => undefined);

    expect(ambient().play).not.toHaveBeenCalled();

    mockPreferences.loaded = true;
    await view.rerender(<AudioHost />);

    await waitFor(() => expect(ambient().play).toHaveBeenCalledTimes(1));
  });

  it("keeps the music paused when the setting is off, and plays it when switched on", async () => {
    mockPreferences.music = false;
    const view = await render(<AudioHost />);
    await waitFor(() => expect(ambient().pause).toHaveBeenCalled());

    expect(ambient().play).not.toHaveBeenCalled();

    mockPreferences.music = true;
    await view.rerender(<AudioHost />);

    await waitFor(() => expect(ambient().play).toHaveBeenCalledTimes(1));
  });

  it("pauses in the background and resumes in the foreground", async () => {
    await render(<AudioHost />);
    await waitFor(() => expect(ambient().play).toHaveBeenCalledTimes(1));

    appState = "background";
    await act(async () => appStateChanged());
    expect(ambient().pause).toHaveBeenCalledTimes(1);

    appState = "active";
    await act(async () => appStateChanged());
    expect(ambient().play).toHaveBeenCalledTimes(2);
  });

  it("does not start the music for an app that opens in the background", async () => {
    appState = "background";
    await render(<AudioHost />);
    await waitFor(() => expect(ambient().pause).toHaveBeenCalled());

    expect(ambient().play).not.toHaveBeenCalled();
  });

  it("still plays, and warns in development, when the audio mode cannot be set", async () => {
    mockSetAudioMode.mockRejectedValue(new Error("no native module"));
    await render(<AudioHost />);

    await waitFor(() => expect(ambient().play).toHaveBeenCalledTimes(1));
    expect(warn).toHaveBeenCalledWith(expect.stringContaining("setAudioModeAsync"), expect.any(Error));
  });

  it("releases its players when it unmounts", async () => {
    const view = await render(<AudioHost />);
    await waitFor(() => expect(ambient().play).toHaveBeenCalled());

    await view.unmount();

    for (const player of mockPlayers) expect(player.release).toHaveBeenCalledTimes(1);
  });
});
