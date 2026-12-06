import { useAudioHost } from "@/viewmodels/useAudioHost";

/** Mounted once at the root. It draws nothing; it keeps the audio in step with the settings. */
export function AudioHost(): null {
  useAudioHost();
  return null;
}
