import * as Location from "expo-location";

import { withTimeout } from "@/core/async/withTimeout";

const RECENT_FIX_MS = 30 * 60_000;
const FRESH_FIX_TIMEOUT_MS = 10_000;
const CURRENT_FIX_TIMEOUT_MS = 15_000;
const GEOCODE_TIMEOUT_MS = 5_000;

export type Coordinates = { latitude: number; longitude: number };
export type CurrentCoordinates = Coordinates & { altitude?: number };

export type LocationErrorKind = "denied" | "unavailable";

const MESSAGES: Record<LocationErrorKind, string> = {
  denied: "Allow Orbit to access your location in Settings, then try again.",
  unavailable:
    "Could not find your location. Turn on location services in Settings and try again.",
};

/** A friendly, user-facing location failure. */
export class LocationError extends Error {
  readonly kind: LocationErrorKind;
  /** The system will not ask again: only the Settings app can grant access. */
  readonly blocked: boolean;

  constructor(kind: LocationErrorKind, message: string = MESSAGES[kind], blocked = false) {
    super(message);
    this.name = "LocationError";
    this.kind = kind;
    this.blocked = blocked;
  }
}

/** Asks for foreground location access; throws LocationError when it is not given. */
export async function ensureLocationPermission(): Promise<void> {
  let permission: Location.LocationPermissionResponse;
  try {
    permission = await Location.requestForegroundPermissionsAsync();
  } catch {
    throw new LocationError(
      "unavailable",
      "Could not request location access. Check Settings and try again.",
    );
  }
  if (!permission.granted) throw new LocationError("denied", MESSAGES.denied, !permission.canAskAgain);
}

function fixOf({ latitude, longitude, altitude }: Location.LocationObjectCoords): CurrentCoordinates {
  const fix: CurrentCoordinates = { latitude, longitude };
  if (typeof altitude === "number") fix.altitude = altitude;
  return fix;
}

/**
 * One balanced-accuracy GPS fix after asking for permission. Throws LocationError,
 * also when the phone gives no fix in time.
 */
export async function getCurrentCoordinates(): Promise<CurrentCoordinates> {
  await ensureLocationPermission();
  try {
    const { coords } = await withTimeout(
      Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }),
      CURRENT_FIX_TIMEOUT_MS,
    );
    return fixOf(coords);
  } catch {
    throw new LocationError("unavailable");
  }
}

/** True while the system would still show its location prompt. */
export async function canAskForLocation(): Promise<boolean> {
  try {
    const permission = await Location.getForegroundPermissionsAsync();
    return String(permission.status) === "undetermined" && permission.canAskAgain;
  } catch {
    return false;
  }
}

/**
 * The user's position when access is already granted (never prompts), else null.
 * A recent last-known fix is used as is; an older one only when a fresh fix fails.
 */
export async function getKnownCoordinates(): Promise<CurrentCoordinates | null> {
  try {
    if (!(await Location.getForegroundPermissionsAsync()).granted) return null;
  } catch {
    return null;
  }
  const known = await Location.getLastKnownPositionAsync().catch(() => null);
  if (known && Date.now() - known.timestamp <= RECENT_FIX_MS) return fixOf(known.coords);
  try {
    const { coords } = await withTimeout(
      // No settings dialog: this path must never interrupt the user.
      Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
        mayShowUserSettingsDialog: false,
      }),
      FRESH_FIX_TIMEOUT_MS,
    );
    return fixOf(coords);
  } catch {
    return known ? fixOf(known.coords) : null;
  }
}

/** "30.04° N, 31.23° E" */
export function formatCoordinates({ latitude, longitude }: Coordinates): string {
  return `${Math.abs(latitude).toFixed(2)}° ${latitude >= 0 ? "N" : "S"}, ${Math.abs(longitude).toFixed(2)}° ${longitude >= 0 ? "E" : "W"}`;
}

/** "City, Region" from the device geocoder, or the coordinates when it has no answer. */
export async function placeLabel(coords: Coordinates): Promise<string> {
  try {
    const [address] = await withTimeout(
      Location.reverseGeocodeAsync(coords),
      GEOCODE_TIMEOUT_MS,
    );
    const parts = [
      address?.city ?? address?.district,
      address?.region ?? address?.country,
    ].filter((part): part is string => Boolean(part));
    if (parts.length) return [...new Set(parts)].join(", ");
  } catch {
    // Coordinates still work when a device cannot resolve an address.
  }
  return formatCoordinates(coords);
}
