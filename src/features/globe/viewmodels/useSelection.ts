import { satelliteDetails } from "@/core/orbit/details";
import type { DevicePreferences } from "@/core/preferences";
import type { OrbitCatalogue } from "@/core/satellites/OrbitCatalogue";
import { useCallback, useEffect, useState } from "react";

import { formatDetails, type SatelliteDetailsView } from "./formatDetails";

const DETAILS_REFRESH_MS = 1000;

/** The selected object and the live figures for it, refreshed every second. */
export function useSelection(
  catalogue: OrbitCatalogue,
  getDate: () => Date,
  units: DevicePreferences["units"],
) {
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [details, setDetails] = useState<SatelliteDetailsView | null>(null);

  const detailsFor = useCallback(
    (id: number) => {
      const satellite = catalogue.get(id);
      const raw = satellite ? satelliteDetails(satellite, getDate()) : null;

      return raw ? formatDetails(raw, units) : null;
    },
    [catalogue, units, getDate],
  );

  const selectSatellite = useCallback(
    (id: number) => {
      setSelectedId(id);
      setDetails(detailsFor(id));
    },
    [detailsFor],
  );

  const clearSelection = useCallback(() => {
    setSelectedId(null);
    setDetails(null);
  }, []);

  useEffect(() => {
    if (selectedId === null) return;

    const timer = setInterval(
      () => setDetails(detailsFor(selectedId)),
      DETAILS_REFRESH_MS,
    );

    return () => clearInterval(timer);
  }, [selectedId, detailsFor]);

  // A refresh can drop the object. Nothing is left to show, so let go of it
  // rather than keep a camera flight and a timer running for nothing.
  if (selectedId !== null && !catalogue.objects.has(selectedId)) {
    setSelectedId(null);
    setDetails(null);
  }

  return { selectedId, details, selectSatellite, clearSelection };
}
