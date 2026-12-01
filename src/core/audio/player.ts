import { createAudioPlayer, type AudioPlayer } from "expo-audio";

import { getDevicePreferences } from "@/core/preferences";
import { AMBIENT, SOUNDS, type SoundName } from "./sounds";

const effects = new Map<SoundName, AudioPlayer>();
let ambient: AudioPlayer | null = null;

function effectPlayer(name: SoundName): AudioPlayer {
  let player = effects.get(name);
  if (!player) {
    player = createAudioPlayer(SOUNDS[name].source);
    player.volume = SOUNDS[name].volume;
    effects.set(name, player);
  }
  return player;
}

export function playSound(name: SoundName): void {
  if (!getDevicePreferences().soundEffects) return;
  const player = effectPlayer(name);
  player
    .seekTo(0)
    .then(() => player.play())
    // A missed interface sound is not worth telling the user about.
    .catch(() => undefined);
}

export function setMusicPlaying(on: boolean): void {
  if (!ambient) {
    if (!on) return;
    ambient = createAudioPlayer(AMBIENT.source);
    ambient.loop = true;
    ambient.volume = AMBIENT.volume;
  }
  if (on) ambient.play();
  else ambient.pause();
}
