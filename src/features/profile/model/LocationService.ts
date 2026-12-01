import * as Location from "expo-location";
import { Platform } from "react-native";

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
  formatted_address?: unknown;
  geometry?: { location?: { lat?: unknown; lng?: unknown } };
};

const GEOCODE_URL = "https://maps.googleapis.com/maps/api/geocode/json";

function parseGooglePlaces(data: unknown): Place[] {
  const { status, results } = isRecord(data) ? data : {};
  if (status === "ZERO_RESULTS") return [];
  if (status !== "OK" || !Array.isArray(results)) {
    // Usually a missing or restricted API key; the device geocoder takes over.
    if (__DEV__) console.warn(`Google geocoding answered ${String(status)}.`);
    throw new Error("Google place search is unavailable.");
  }

  const places: Place[] = [];
  for (const result of results as GoogleResult[]) {
    const latitude = result.geometry?.location?.lat;
    const longitude = result.geometry?.location?.lng;
    const name = typeof result.formatted_address === "string" ? result.formatted_address.trim() : "";
    if (
      name &&
      typeof latitude === "number" &&
      typeof longitude === "number" &&
      Math.abs(latitude) <= 90 &&
      Math.abs(longitude) <= 180
    ) {
      places.push({ name, latitude, longitude });
    }
    if (places.length === 5) break;
  }
  return places;
}

async function googlePlaces(query: string, key: string): Promise<Place[]> {
  const data = await requestJson(
    `${GEOCODE_URL}?address=${encodeURIComponent(query)}&key=${encodeURIComponent(key)}`,
  );
  return parseGooglePlaces(data);
}

async function devicePlaces(address: string): Promise<Place[]> {
  if (Platform.OS === "android") await ensureLocationPermission();

  try {
    const coordinates = await Location.geocodeAsync(address);
    const places: Place[] = [];
    // Resolve labels in sequence to avoid overwhelming the native geocoder.
    for (const coords of coordinates.slice(0, 5)) {
      places.push({
        latitude: coords.latitude,
        longitude: coords.longitude,
        name: await placeLabel(coords),
      });
    }
    return places;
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
    } catch {
      // A device lookup can still answer when Google is unavailable.
    }
  }
  return devicePlaces(address);
}
