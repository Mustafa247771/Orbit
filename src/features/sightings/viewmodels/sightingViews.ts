// Display strings for the Log sighting and journal views.

import { formatDateTime, pad2 } from "@/core/time/format";
import { CAPTION_MAX, OBJECT_NAME_MAX } from "@/features/community/model/postValidation";
import {
  SIGHTING_OBJECTS,
  VISIBILITY_OPTIONS,
  type Sighting,
  type SightingLocation,
  type SightingVisibility,
} from "../model/Sighting";

export const OBJECT_OPTIONS = SIGHTING_OBJECTS;
export const SIGHTING_VISIBILITY_OPTIONS = VISIBILITY_OPTIONS;
export const CAPTION_LIMIT = CAPTION_MAX;
export const NAME_LIMIT = OBJECT_NAME_MAX;

export type { SightingVisibility };

const HINTS: Record<SightingVisibility, string> = {
  private: "Only you can see it, in your journal on this phone.",
  community:
    "Your post shows the photo, the time you saw it, your city and a rough position (about 11 km). Location data is removed from JPEG and HEIC photos; other photo details can remain.",
};

export const visibilityHint = (visibility: SightingVisibility) => HINTS[visibility];

export const captionCounterText = (caption: string) => `${caption.length}/${CAPTION_MAX}`;

/** "2026-12-05 21:40", the form the time field accepts. */
export function observedText(at: number): string {
  const date = new Date(at);
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())} ${pad2(date.getHours())}:${pad2(date.getMinutes())}`;
}

export const locationRow = (location: SightingLocation | null) => ({
  label: location?.cityLabel ?? "Use current location",
  hint: location
    ? "Exact coordinates stay on this phone"
    : "Optional. Tap to attach where you are now",
});

export type SaveAlert = {
  title: string;
  message: string;
  buttons: { label: string; target: "stay" | "journal" | "community" }[];
};

export function saveAlert(visibility: SightingVisibility): SaveAlert {
  const shared = visibility === "community";
  return {
    title: "Sighting saved",
    message: shared
      ? "Saved on this phone. Open Community to share it with your account."
      : "Saved in your private observation journal.",
    buttons: [
      { label: "Stay here", target: "stay" },
      shared
        ? { label: "View community", target: "community" }
        : { label: "View journal", target: "journal" },
    ],
  };
}

export type JournalEntry = {
  id: string;
  photoUri: string;
  title: string;
  when: string;
  place: string;
  caption: string;
  status: string;
  deleteMessage: string;
  deleteLabel: string;
};

export function journalEntry(sighting: Sighting, shared: boolean): JournalEntry {
  const community = sighting.visibility === "community";
  return {
    id: sighting.id,
    photoUri: sighting.photoUri,
    title: sighting.objectName,
    when: formatDateTime(Date.parse(sighting.observedAt)),
    place: sighting.location?.cityLabel ?? "No place attached",
    caption: sighting.caption,
    status: shared ? "Shared" : community ? "Waiting to share" : "Private",
    deleteMessage: shared
      ? "This removes it from your journal. The community post stays; delete that in Community."
      : community
        ? "This removes it from your journal, and it will not be shared."
        : "This removes it and its photo from this phone.",
    deleteLabel: `Delete the ${sighting.objectName} sighting`,
  };
}
