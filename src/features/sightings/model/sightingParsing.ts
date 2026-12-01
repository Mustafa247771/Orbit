import { isRecord } from "@/core/validation/guards";
import type { Sighting } from "./Sighting";

export function parseSightings(raw: unknown): Sighting[] | null {
  if (!Array.isArray(raw)) return null;
  const sightings: Sighting[] = [];
  for (const value of raw) {
    if (
      !isRecord(value) ||
      typeof value.id !== "string" ||
      typeof value.objectId !== "string" ||
      typeof value.objectName !== "string" ||
      typeof value.caption !== "string" ||
      typeof value.observedAt !== "string" ||
      typeof value.photoUri !== "string" ||
      (value.visibility !== "private" && value.visibility !== "community")
    )
      return null;
    const location = value.location ?? null;
    if (
      location !== null &&
      (!isRecord(location) ||
        typeof location.cityLabel !== "string" ||
        typeof location.latitude !== "number" ||
        !Number.isFinite(location.latitude) ||
        typeof location.longitude !== "number" ||
        !Number.isFinite(location.longitude))
    )
      return null;
    sightings.push({
      id: value.id,
      ownerUid:
        typeof value.ownerUid === "string" && value.ownerUid
          ? value.ownerUid
          : null,
      objectId: value.objectId,
      objectName: value.objectName,
      caption: value.caption,
      observedAt: value.observedAt,
      photoUri: value.photoUri,
      location: location as Sighting["location"],
      visibility: value.visibility,
    });
  }
  return sightings;
}
