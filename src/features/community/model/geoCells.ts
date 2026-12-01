import { EARTH_RADIUS_KM } from "../../../core/orbit/frames.ts";

export const NEARBY_RADIUS_KM = 150;

const toRadians = (degrees: number) => (degrees * Math.PI) / 180;

// Keeps a longitude cell inside -180..179.
const wrapLon = (cell: number) => ((((cell + 180) % 360) + 360) % 360) - 180;

export function cellOf(lat: number, lon: number): string {
  return `${Math.floor(lat)}:${wrapLon(Math.floor(lon))}`;
}

export function neighbourCells(lat: number, lon: number): string[] {
  const radius = NEARBY_RADIUS_KM / EARTH_RADIUS_KM;
  const latSpan = (radius * 180) / Math.PI;
  const crossesPole = Math.abs(lat) + latSpan >= 90;
  const lonSpan = crossesPole
    ? 180
    : (Math.asin(Math.sin(radius) / Math.cos(toRadians(lat))) * 180) / Math.PI;
  const cells = new Set<string>();
  const firstRow = Math.floor(Math.max(-90, lat - latSpan));
  const lastRow = Math.floor(Math.min(90, lat + latSpan));
  for (let row = firstRow; row <= lastRow; row++) {
    for (
      let column = Math.floor(lon - lonSpan);
      column <= Math.floor(lon + lonSpan);
      column++
    ) {
      cells.add(`${row}:${wrapLon(column)}`);
    }
  }
  return [...cells];
}

type Point = { latitude: number; longitude: number };

export function distanceKm(a: Point, b: Point): number {
  const dLat = toRadians(b.latitude - a.latitude);
  const dLon = toRadians(b.longitude - a.longitude);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRadians(a.latitude)) *
      Math.cos(toRadians(b.latitude)) *
      Math.sin(dLon / 2) ** 2;

  return 2 * EARTH_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(h)));
}
