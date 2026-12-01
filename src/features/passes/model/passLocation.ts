import type { ObserverLocation } from "@/core/orbit/observer";
import type { SavedLocation } from "@/features/profile/model/Profile";

export function pickPassLocation(
  profile: { locations: SavedLocation[] } | null,
): SavedLocation | null {
  return (
    profile?.locations.find((place) => place.isDefault) ??
    profile?.locations[0] ??
    null
  );
}

/** Where reminders are predicted for: the user's current position, else their default saved place. */
export function reminderLocation(
  profile: { locations: SavedLocation[] },
  current: ObserverLocation | null,
): (ObserverLocation & { id: string }) | null {
  return current ? { ...current, id: "current" } : pickPassLocation(profile);
}
