import * as Location from "expo-location";
import { Platform } from "react-native";

import { withTimeout } from "@/core/async/withTimeout";
import {
  ensureLocationPermission,
  getCurrentCoordinates,
  placeLabel,
} from "@/core/location/location";
import { requestJson } from "@/core/network/requestJson";
import { isRecord } from "@/core/validation/guards";
import { validateSearchQuery } from "./profileValidation";

export type Place = { name: string; latitude: number; longitude: number };

export async function currentPlace(): Promise<Place> {
  const { latitude, longitude } = await getCurrentCoordinates();
  return { latitude, longitude, name: await placeLabel({ latitude, longitude }) };
}

type GoogleResult = {
  formattedAddress?: unknown;
  location?: { latitude?: unknown; longitude?: unknown };
};

// Geocoding API v4: a Maps Demo Key does not cover the older geocode/json API.
const GEOCODE_URL = "https://geocode.googleapis.com/v4/geocode/address";
const MAX_RESULTS = 5;
// One deadline for the phone's lookup and all its labels.
const DEVICE_SEARCH_TIMEOUT_MS = 15_000;

function parseGooglePlaces(data: unknown): Place[] {
  // An address Google does not know is answered with `{}`.
  const results = isRecord(data) ? (data.results ?? []) : null;
  if (!Array.isArray(results)) throw new Error("Google sent an unusable answer.");

  const places: Place[] = [];
  for (const result of results as GoogleResult[]) {
    const latitude = result.location?.latitude;
    const longitude = result.location?.longitude;
    const name = typeof result.formattedAddress === "string" ? result.formattedAddress.trim() : "";
    if (
      name &&
      typeof latitude === "number" &&
      typeof longitude === "number" &&
      Math.abs(latitude) <= 90 &&
      Math.abs(longitude) <= 180
    ) {
      places.push({ name, latitude, longitude });
    }
    if (places.length === MAX_RESULTS) break;
  }
  return places;
}

async function googlePlaces(query: string, key: string): Promise<Place[]> {
  // The key goes in a header, so it never appears in a URL.
  const data = await requestJson(
    `${GEOCODE_URL}?languageCode=en&addressQuery=${encodeURIComponent(query)}`,
    { headers: { "X-Goog-Api-Key": key } },
  );
  return parseGooglePlaces(data);
}

async function phoneLookup(address: string): Promise<Place[]> {
  const coordinates = await Location.geocodeAsync(address);
  const places: Place[] = [];
  // Resolve labels in sequence to avoid overwhelming the native geocoder.
  for (const coords of coordinates.slice(0, MAX_RESULTS)) {
    places.push({
      latitude: coords.latitude,
      longitude: coords.longitude,
      name: await placeLabel(coords),
    });
  }
  return places;
}

async function devicePlaces(address: string): Promise<Place[]> {
  if (Platform.OS === "android") await ensureLocationPermission();

  try {
    return await withTimeout(phoneLookup(address), DEVICE_SEARCH_TIMEOUT_MS);
  } catch {
    throw new Error(
      "Could not search for places. Check your connection and location services, then try again.",
    );
  }
}

export async function searchPlaces(query: string): Promise<Place[]> {
  const problem = validateSearchQuery(query);
  if (problem) throw new Error(problem);
  const address = query.trim();
  const key = process.env.EXPO_PUBLIC_GOOGLE_MAPS_API_KEY?.trim();

  if (key) {
    try {
      return await googlePlaces(address, key);
    } catch (failure) {
      // A device lookup can still answer when Google is unavailable.
      if (__DEV__) console.warn("Google place search failed.", String(failure));
    }
  }
  return devicePlaces(address);
}
