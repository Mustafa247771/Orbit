import { cachedJson } from "@/core/cache/cachedJson";
import { requestJson } from "@/core/network/requestJson";
import type { ObserverLocation } from "@/core/orbit/observer";
import { isRecord } from "@/core/validation/guards";
import type { CloudForecast } from "./cloudForecast";

function parseForecast(raw: unknown): CloudForecast | null {
  if (
    !isRecord(raw) ||
    !Array.isArray(raw.times) ||
    !Array.isArray(raw.cloudCover) ||
    !raw.times.length ||
    raw.times.length !== raw.cloudCover.length
  )
    return null;
  if (
    !raw.times.every(
      (time) => typeof time === "number" && Number.isFinite(time),
    ) ||
    !raw.cloudCover.every(
      (cloud) =>
        typeof cloud === "number" &&
        Number.isFinite(cloud) &&
        cloud >= 0 &&
        cloud <= 100,
    )
  )
    return null;
  const times = raw.times as number[];
  if (times.some((time, index) => index > 0 && time <= times[index - 1]))
    return null;
  return { times, cloudCover: raw.cloudCover as number[] };
}

export async function getCloudForecast(
  location: ObserverLocation,
): Promise<CloudForecast | null> {
  const latitude = location.latitude.toFixed(2);
  const longitude = location.longitude.toFixed(2);
  try {
    const result = await cachedJson({
      key: `clouds-${latitude}-${longitude}.json`,
      ttlMs: 60 * 60 * 1000,
      parse: parseForecast,
      fetch: async () => {
        const raw = await requestJson(
          `https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}&hourly=cloud_cover&forecast_days=8&timezone=GMT`,
        );
        const hourly =
          isRecord(raw) && isRecord(raw.hourly) ? raw.hourly : null;
        const forecast = parseForecast({
          times: Array.isArray(hourly?.time)
            ? hourly.time.map((time) =>
                typeof time === "string" ? Date.parse(`${time}Z`) : NaN,
              )
            : [],
          cloudCover: hourly?.cloud_cover,
        });
        if (!forecast) throw new Error("Weather response was incomplete.");
        return forecast;
      },
    });
    return result.value;
  } catch {
    // Passes remain useful without weather; optical visibility stays unknown.
    return null;
  }
}
