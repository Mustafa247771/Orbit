export type CloudForecast = { times: number[]; cloudCover: number[] };

/** Use the nearest forecast hour, and never turn missing weather into clear sky. */
export function cloudsAt(
  forecast: CloudForecast | null,
  at: number,
): number | null {
  if (!forecast) return null;
  const index = forecast.times.findIndex((time) => time >= at);
  if (index < 0) return null;
  const candidates = [index, Math.max(0, index - 1)];
  const nearest = candidates.reduce((a, b) =>
    Math.abs(forecast.times[a] - at) < Math.abs(forecast.times[b] - at) ? a : b,
  );
  if (Math.abs(forecast.times[nearest] - at) > 90 * 60_000) return null;
  const value = forecast.cloudCover[nearest];
  return Number.isFinite(value) && value >= 0 && value <= 100 ? value : null;
}
