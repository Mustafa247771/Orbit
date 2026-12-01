export const SOUNDS = {
  menuSwoosh: { source: require("@/assets/audio/menu-swoosh.mp3"), volume: 0.6 },
} as const;

export type SoundName = keyof typeof SOUNDS;

export const AMBIENT = {
  source: require("@/assets/audio/orbit-ambient.mp3"),
  volume: 0.35,
} as const;
