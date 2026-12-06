import type { SightingVisibility } from "../../sightings/model/Sighting";

export type ObservationMode = "naked-eye" | "telescope";

export const OBSERVATION_MODE_SEGMENTS: readonly {
  value: ObservationMode;
  label: string;
}[] = [
  { value: "naked-eye", label: "Naked eye" },
  { value: "telescope", label: "Telescope" },
];

export type NumberRange = { min: number; max: number; step: number };

export const LEAD_TIME_OPTIONS = [5, 10, 15, 20, 30, 60] as const;
/** The same options as a SegmentedControl's choices (minutes, as text). */
export const LEAD_TIME_SEGMENTS = LEAD_TIME_OPTIONS.map((minutes) => ({
  value: String(minutes),
  label: String(minutes),
}));
export const PROFILE_NOT_READY = "Your profile is not ready. Sign in and try again.";
export const PROFILE_SAVE_FAILED = "Your changes could not be saved. Please try again.";
export const PROFILE_LOAD_FAILED =
  "Your saved profile could not be loaded, so nothing can be changed yet. Check your connection and try again.";
export const ELEVATION_RANGE: NumberRange = { min: 0, max: 45, step: 5 };
export const CLOUD_RANGE: NumberRange = { min: 0, max: 100, step: 10 };
export const MAX_LOCATIONS = 10;

export type NotificationSettings = {
  passAlerts: boolean;
  launchReminders: boolean;
  dailyPicture: boolean;
  badges: boolean;
  /** Community alerts shown in the inbox, switched per type on this device. */
  communityLikes: boolean;
  communityComments: boolean;
  communityFollows: boolean;
};

/** Settings that belong to a signed-in account. */
export type AccountSettings = {
  observationMode: ObservationMode;
  leadMinutes: number;
  minElevation: number;
  maxCloud: number;
  notifications: NotificationSettings;
  sightingVisibility: SightingVisibility;
};

export type SavedLocation = {
  id: string;
  name: string;
  latitude: number;
  longitude: number;
  isDefault: boolean;
};

export type AccountProfile = {
  settings: AccountSettings;
  locations: SavedLocation[];
  photoUri: string | null;
};

export const DEFAULT_ACCOUNT_SETTINGS: AccountSettings = {
  observationMode: "naked-eye",
  leadMinutes: 15,
  minElevation: 10,
  maxCloud: 30,
  notifications: {
    passAlerts: true,
    launchReminders: true,
    dailyPicture: true,
    badges: true,
    communityLikes: true,
    communityComments: true,
    communityFollows: true,
  },
  sightingVisibility: "private",
};

export const EMPTY_ACCOUNT_PROFILE: AccountProfile = {
  settings: DEFAULT_ACCOUNT_SETTINGS,
  locations: [],
  photoUri: null,
};
