import { useEffect, useState } from "react";
import type { ObserverLocation } from "@/core/orbit/observer";
import {
  fromSatelliteElements,
  type TrackedSatellite,
} from "@/core/orbit/propagate";
import {
  getElements,
  readCached,
} from "@/core/satellites/CatalogueRepository";
import type { SatelliteElements } from "@/core/satellites/SatelliteData";
import { readTracking } from "@/core/satellites/TrackingRepository";
import { candidateIds, ISS_ID, nearestAbove } from "../model/targets";

const NEAREST_REFRESH_MS = 5000;

type Candidate = { id: number; satellite: TrackedSatellite };
type Result = { uid: string | null; id: number | null; error: string | null };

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
  const elements = new Map<number, SatelliteElements>(
    catalogue?.objects
      .filter((object) => wanted.has(object.id))
      .map((object) => [object.id, object.elements]),
  );
  if (!elements.has(ISS_ID)) {
    try {
      elements.set(ISS_ID, (await getElements(ISS_ID)).elements);
    } catch (error) {
      if (elements.size === 0) throw error;
    }
  }
  return [...elements].flatMap(([id, value]) => {
    try {
      return [{ id, satellite: fromSatelliteElements(value) }];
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
          setResult({ uid, id: chosen, error: null });
        };
        update();
        timer = setInterval(update, NEAREST_REFRESH_MS);
      },
      (error: unknown) => {
        if (active)
          setResult({
            uid,
            id: null,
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
    searched: own !== null,
    error: own?.error ?? null,
  };
}
