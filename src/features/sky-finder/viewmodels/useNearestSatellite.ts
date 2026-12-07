import { useEffect, useState } from "react";
import type { ObserverLocation } from "@/core/orbit/observer";
import {
  fromSatelliteElements,
  type TrackedSatellite,
} from "@/core/orbit/propagate";
import {
  getElements,
  GROUP_TTL_MS,
  readCached,
  type ElementsResult,
} from "@/core/satellites/CatalogueRepository";
import { readTracking } from "@/core/satellites/TrackingRepository";
import { candidateIds, ISS_ID, nearestAbove } from "../model/targets";

const NEAREST_REFRESH_MS = 5000;

export type Ephemeris = Pick<ElementsResult, "elements" | "stale">;
type Candidate = {
  id: number;
  satellite: TrackedSatellite;
  ephemeris: Ephemeris;
};
type Result = {
  uid: string | null;
  id: number | null;
  ephemeris: Ephemeris | null;
  error: string | null;
};

// Reads the cached catalogue only: CelesTrak blocks repeat downloads, so just a
// missing ISS is fetched on its own.
async function loadCandidates(uid: string | null): Promise<Candidate[]> {
  const [trackedIds, { catalogue }] = await Promise.all([
    readTracking(uid).then(
      ({ preferences }) => preferences.trackedIds,
      () => [],
    ),
    readCached(),
  ]);
  const wanted = new Set(
    candidateIds(trackedIds, catalogue?.brightIds ?? []),
  );
  const age = Date.now() - (catalogue?.updatedAt ?? 0);
  // Past the catalogue's own refresh age, Sky Finder calls the data cached.
  const stale = !(age >= 0 && age < GROUP_TTL_MS);
  const elements = new Map<number, Ephemeris>(
    catalogue?.objects
      .filter((object) => wanted.has(object.id))
      .map((object) => [object.id, { elements: object.elements, stale }]),
  );
  if (!elements.has(ISS_ID)) {
    try {
      const { elements: iss, stale: issStale } = await getElements(ISS_ID);
      elements.set(ISS_ID, { elements: iss, stale: issStale });
    } catch (error) {
      if (elements.size === 0) throw error;
    }
  }
  return [...elements].flatMap(([id, ephemeris]) => {
    try {
      return [
        { id, satellite: fromSatelliteElements(ephemeris.elements), ephemeris },
      ];
    } catch {
      return [];
    }
  });
}

export function useNearestSatellite(
  observer: ObserverLocation | null,
  uid: string | null,
  enabled: boolean,
) {
  const [result, setResult] = useState<Result | null>(null);

  useEffect(() => {
    if (!enabled || !observer) return;
    let active = true;
    let timer: ReturnType<typeof setInterval> | undefined;

    loadCandidates(uid).then(
      (candidates) => {
        if (!active) return;
        let chosen: number | null = null;
        const update = () => {
          chosen = nearestAbove(candidates, observer, new Date(), chosen);
          // The same object each time, so the bearing hook does not restart.
          const ephemeris =
            candidates.find((item) => item.id === chosen)?.ephemeris ?? null;
          setResult({ uid, id: chosen, ephemeris, error: null });
        };
        update();
        timer = setInterval(update, NEAREST_REFRESH_MS);
      },
      (error: unknown) => {
        if (active)
          setResult({
            uid,
            id: null,
            ephemeris: null,
            error:
              error instanceof Error
                ? error.message
                : "Satellite bearings unavailable.",
          });
      },
    );
    return () => {
      active = false;
      clearInterval(timer);
      setResult(null);
    };
  }, [observer, uid, enabled]);

  const own = enabled && result?.uid === uid ? result : null;
  return {
    noradId: own?.id ?? null,
    ephemeris: own?.ephemeris ?? null,
    searched: own !== null,
    error: own?.error ?? null,
  };
}
