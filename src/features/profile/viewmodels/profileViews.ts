// Display values for the Profile views.

import { formatCoordinates } from "@/core/location/location";
import {
  MAX_LOCATIONS,
  type NotificationSettings,
  type SavedLocation,
} from "../model/Profile";
import { PLACE_NAME_MAX } from "../model/profileValidation";

export {
  LEAD_TIME_SEGMENTS,
  OBSERVATION_MODE_SEGMENTS,
  type ObservationMode,
} from "../model/Profile";
export { NAME_MAX, PLACE_NAME_MAX, SEARCH_QUERY_MAX } from "../model/profileValidation";

const NOTIFICATION_ROWS = [
  {
    key: "launchReminders",
    label: "Launch reminders",
    hint: "Reminders for the next 10 launches, using your reminder lead time.",
  },
  {
    key: "dailyPicture",
    label: "NASA picture each morning",
    hint: "A reminder to view today's space picture at 09:00 local time.",
  },
  {
    key: "badges",
    label: "Badges",
    hint: "A notification when you earn a new badge.",
  },
  {
    key: "communityLikes",
    label: "Likes on my sightings",
    hint: "When someone stars one of your sightings.",
  },
  {
    key: "communityComments",
    label: "Comments on my sightings",
    hint: "When someone comments on one of your sightings.",
  },
  {
    key: "communityFollows",
    label: "New followers",
    hint: "When someone starts following you.",
  },
] as const;

export type NotificationRow = {
  key: keyof NotificationSettings;
  label: string;
  hint: string;
  value: boolean;
};

export const notificationRows = (settings: NotificationSettings): NotificationRow[] =>
  NOTIFICATION_ROWS.map((row) => ({ ...row, value: settings[row.key] }));

export type PlaceView = {
  id: string;
  name: string;
  coordinates: string;
  isDefault: boolean;
};

export const placeViews = (locations: readonly SavedLocation[]): PlaceView[] =>
  locations.map((place) => ({
    id: place.id,
    name: place.name,
    coordinates: formatCoordinates(place),
    isDefault: place.isDefault,
  }));

export const placesLimitText = (count: number) =>
  count >= MAX_LOCATIONS
    ? `You have saved ${MAX_LOCATIONS} places. Manage your locations to remove one first.`
    : null;

export const PLACE_NAME_HINT = `Choose a name of up to ${PLACE_NAME_MAX} characters, such as Home or Desert lookout.`;
