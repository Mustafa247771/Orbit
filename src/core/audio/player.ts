import { createAudioPlayer, type AudioPlayer, type AudioSource } from "expo-audio";

import { getDevicePreferences } from "@/core/preferences";
import { AMBIENT, SOUNDS, type SoundName } from "./sounds";

type Voice = { player: AudioPlayer; close: () => void };

const effects = new Map<SoundName, Voice>();
let ambient: Voice | null = null;

/** The user is never told about a missed sound, but a developer must never be left guessing. */
export function warnAudio(what: string, error: unknown): void {
  if (__DEV__) console.warn(`[audio] ${what}`, error);
}

// Load and playback failures are not rejected promises: the native player reports them as `status.error`.
function open(label: string, source: AudioSource, volume: number, loop = false): Voice {
  const player = createAudioPlayer(source);
  player.volume = volume;
  player.loop = loop;
  const watching = player.addListener("playbackStatusUpdate", (status) => {
    if (status.error) warnAudio(`${label} failed to play`, status.error);
  });
  return {
    player,
    close: () => {
      watching.remove();
      player.release();
    },
  };
}

/** Creates every player up front so the first tap does not wait for a load. Returns the cleanup. */
export function initAudio(): () => void {
  for (const name of Object.keys(SOUNDS) as SoundName[]) {
    effects.set(name, open(`sound "${name}"`, SOUNDS[name].source, SOUNDS[name].volume));
  }
  ambient = open("ambient music", AMBIENT.source, AMBIENT.volume, true);

  return () => {
    effects.forEach((voice) => voice.close());
    effects.clear();
    ambient?.close();
    ambient = null;
  };
}

// No `isLoaded` guard: on Android it reads false once a sound has ended, which would drop every replay.
// Playing before the load finishes is queued natively.
export function playSound(name: SoundName): void {
  if (!getDevicePreferences().soundEffects) return;
  const player = effects.get(name)?.player;
  if (!player) return;
  player
    .seekTo(0)
    .then(() => player.play())
    .catch((error: unknown) => warnAudio(`sound "${name}" failed to start`, error));
}

export function setMusicPlaying(on: boolean): void {
  if (on) ambient?.player.play();
  else ambient?.player.pause();
}
