// What a post may say about where it was seen: the city, and a position rounded to
// one decimal (about 11 km). Exact coordinates never leave the phone.
const SCALE = 10;

// `placeLabel` falls back to "30.04° N, 31.24° E" when the geocoder has no answer.
const COORDINATE_LABEL = /\d\s*°\s*[NSEW]\b/;

export function coarseCoordinate(value: number | null | undefined): number | null {
  return typeof value === "number" && Number.isFinite(value)
    ? Math.round(value * SCALE) / SCALE
    : null;
}

export function publicCity(city: string | null | undefined): string | null {
  return city && !COORDINATE_LABEL.test(city) ? city : null;
}
