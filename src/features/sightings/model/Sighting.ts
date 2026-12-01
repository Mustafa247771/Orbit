export type SightingVisibility = "private" | "community";

export const VISIBILITY_OPTIONS = [
  { value: "private", label: "Private" },
  { value: "community", label: "Community" },
] as const;

export type SightingLocation = {
  cityLabel: string;
  latitude: number;
  longitude: number;
};

export type Sighting = {
  id: string;
  ownerUid: string | null;
  objectId: string;
  objectName: string;
  caption: string;
  observedAt: string;
  photoUri: string;
  location: SightingLocation | null;
  visibility: SightingVisibility;
};

export type NewSightingDraft = Omit<
  Sighting,
  "id" | "photoUri" | "ownerUid"
> & {
  ownerUid: string;
  sourcePhotoUri: string;
};

export const SIGHTING_OBJECTS = [
  { value: "25544", label: "ISS", name: "International Space Station" },
  { value: "satellite", label: "Satellite", name: "Satellite" },
  { value: "other", label: "Other", name: "Other sky object" },
] as const;
