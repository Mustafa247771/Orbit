import { useEffect, useState } from "react";
import { isPermissionBlocked } from "@/core/errors/permissionBlocked";
import { satelliteBearing, type SatelliteBearing } from "@/core/orbit/observer";
import { fromSatelliteElements } from "@/core/orbit/propagate";
import { getCurrentCoordinates } from "@/core/location/location";
import { getElements } from "@/core/satellites/CatalogueRepository";

const BEARING_REFRESH_MS = 5000;
const ISS_ID = 25544;

export function useSatelliteBearing(noradId: number) {
  const [bearing, setBearing] = useState<SatelliteBearing | null>(null);
  const [targetName, setTargetName] = useState(
    noradId === ISS_ID ? "ISS" : `NORAD ${noradId}`,
  );
  const [locationBlocked, setLocationBlocked] = useState(false);
  const [dataState, setDataState] = useState("Retrieving orbit and GPS…");

  useEffect(() => {
    let active = true;
    let timer: ReturnType<typeof setInterval> | undefined;

    async function start() {
      const observer = await getCurrentCoordinates();
      const ephemeris = await getElements(noradId);
      if (!active) return;
      const satellite = fromSatelliteElements(ephemeris.elements);
      setTargetName(noradId === ISS_ID ? "ISS" : satellite.name);
      setDataState(
        ephemeris.stale
          ? "Using cached orbital data"
          : "Live orbital calculation",
      );
      const update = () =>
        setBearing(satelliteBearing(satellite, observer, new Date()));
      update();
      timer = setInterval(update, BEARING_REFRESH_MS);
    }

    start().catch((error) => {
      if (!active) return;
      setDataState(
        error instanceof Error
          ? error.message
          : "Satellite bearings unavailable.",
      );
      setLocationBlocked(isPermissionBlocked(error));
    });
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [noradId]);

  return { bearing, targetName, dataState, locationBlocked };
}
