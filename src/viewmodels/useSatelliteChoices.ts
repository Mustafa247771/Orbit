import { useEffect, useState } from "react";

import { readCached } from "@/core/satellites/CatalogueRepository";
import { readTracking } from "@/core/satellites/TrackingRepository";

const ISS_ID = 25544;

type Loaded = {
  uid: string | null;
  trackedIds: number[];
  names: Map<number, string>;
};

export function useSatelliteChoices(uid: string | null, currentId: number) {
  const [loaded, setLoaded] = useState<Loaded | null>(null);

  useEffect(() => {
    let current = true;
    Promise.all([
      readTracking(uid).then(
        ({ preferences }) => preferences.trackedIds,
        () => [],
      ),
      readCached().then(
        ({ catalogue }) =>
          new Map(catalogue?.objects.map(({ id, name }) => [id, name])),
        () => new Map<number, string>(),
      ),
    ]).then(([trackedIds, names]) => {
      if (current) setLoaded({ uid, trackedIds, names });
    });
    return () => {
      current = false;
    };
  }, [uid]);

  const own = loaded?.uid === uid ? loaded : null;
  const ids = new Set([ISS_ID, ...(own?.trackedIds ?? []), currentId]);
  return [...ids].map((id) => ({
    id: String(id),
    label: id === ISS_ID ? "ISS" : (own?.names.get(id) ?? `NORAD ${id}`),
  }));
}
