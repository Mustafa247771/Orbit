import { useEffect, useState } from "react";
import {
  satelliteBearing,
  type ObserverLocation,
  type SatelliteBearing,
} from "@/core/orbit/observer";
import { fromSatelliteElements } from "@/core/orbit/propagate";
import { getElements } from "@/core/satellites/CatalogueRepository";
import { ISS_ID, nextRise } from "../model/targets";
import type { Ephemeris } from "./useNearestSatellite";

const BEARING_REFRESH_MS = 1000;

type Tracked = {
  id: number;
  name: string | null;
  bearing: SatelliteBearing | null;
  /** Only meaningful while below the horizon; null: not within 24 hours. */
  riseAt: Date | null;
  dataState: string;
  error: string | null;
};

export function useSatelliteBearing(
  noradId: number | null,
  observer: ObserverLocation | null,
  // Nearest mode hands over the elements it chose from, so no per-target fetch.
  preloaded: Ephemeris | null = null,
) {
  const [tracked, setTracked] = useState<Tracked | null>(null);

  useEffect(() => {
    if (noradId === null || !observer) return;
    let active = true;
    let timer: ReturnType<typeof setInterval> | undefined;

    async function start(id: number, location: ObserverLocation) {
      const ephemeris = preloaded ?? (await getElements(id));
      if (!active) return;
      const satellite = fromSatelliteElements(ephemeris.elements);
      const dataState = ephemeris.stale
        ? "Using cached orbital data"
        : "Live orbital calculation";
      // undefined: not searched yet. The search is slow, so it is kept until
      // that time has passed.
      let riseAt: Date | null | undefined;
      const update = () => {
        const now = new Date();
        const bearing = satelliteBearing(satellite, location, now);
        const below = bearing !== null && bearing.elevation <= 0;
        if (below && (riseAt === undefined || (riseAt && riseAt <= now)))
          riseAt = nextRise(satellite, location, now);
        setTracked({
          id,
          name: satellite.name,
          bearing,
          riseAt: riseAt ?? null,
          dataState,
          error: null,
        });
      };
      update();
      timer = setInterval(update, BEARING_REFRESH_MS);
    }

    start(noradId, observer).catch((error: unknown) => {
      if (!active) return;
      const message =
        error instanceof Error
          ? error.message
          : "Satellite bearings unavailable.";
      setTracked({
        id: noradId,
        name: null,
        bearing: null,
        riseAt: null,
        dataState: message,
        error: message,
      });
    });
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [noradId, observer, preloaded]);

  // Keyed by id so the previous satellite never shows under the new choice.
  const own = tracked?.id === noradId ? tracked : null;
  return {
    bearing: own?.bearing ?? null,
    name: noradId === ISS_ID ? "ISS" : (own?.name ?? null),
    riseAt: own?.riseAt ?? null,
    dataState: own?.dataState ?? "Retrieving orbit and GPS…",
    error: own?.error ?? null,
  };
}
