import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { cardinalDirection } from "@/core/orbit/observer";
import { impactHaptic, successHaptic } from "@/core/preferences";
import { useSatelliteChoices } from "@/viewmodels/useSatelliteChoices";
import { formatTime } from "@/core/time/format";
import { useAuthSession } from "@/features/auth/viewmodels/AuthProvider";
import { guidanceFor, lookDirection, pointAt } from "../model/pointing";
import { ISS_ID } from "../model/targets";
import { useCameraFinder } from "./useCameraFinder";
import { useDeviceOrientation } from "./useDeviceOrientation";
import { useNearestSatellite } from "./useNearestSatellite";
import { useObserver } from "./useObserver";
import { useSatelliteBearing } from "./useSatelliteBearing";

export type SkyTarget = { azimuth: string; elevation: string; visible: string };

const NEAREST = "nearest";
const NOTHING_UP = "No satellite is above your horizon right now";

export function useSkyFinderViewModel() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const nearestMode = id === NEAREST;
  const routeId =
    Number.isSafeInteger(Number(id)) && Number(id) > 0 ? Number(id) : ISS_ID;
  const uid = useAuthSession().user?.uid ?? null;
  const choices = useSatelliteChoices(uid, routeId);
  const { observer, error: locationError, locationBlocked } = useObserver();
  const nearest = useNearestSatellite(observer, uid, nearestMode);
  const noradId = nearestMode ? nearest.noradId : routeId;
  const { bearing, name, riseAt, dataState, error } = useSatelliteBearing(
    noradId,
    observer,
    nearestMode ? nearest.ephemeris : null,
  );
  const { axes, declination, calibrated, sensorState } = useDeviceOrientation();
  const [hapticsEnabled, setHapticsEnabled] = useState(true);
  const wasAligned = useRef(false);
  const lastPulseAt = useRef(0);

  const above = bearing !== null && bearing.elevation > 0;
  const reliable =
    sensorState === "active" &&
    calibrated &&
    axes !== null &&
    declination !== null;
  const pointing =
    reliable && bearing ? pointAt(axes, declination, bearing) : null;
  // Only a target above the horizon can be aligned with, seen or felt.
  const skyPointing = above ? pointing : null;
  const aligned = skyPointing?.aligned ?? false;
  const camera = useCameraFinder(pointing, above);

  const targetName =
    noradId === null
      ? "Nearest satellite"
      : (name ??
        choices.find((choice) => choice.id === String(noradId))?.label ??
        `NORAD ${noradId}`);
  const nothingUp = nearest.searched && noradId === null && !nearest.error;
  const loadError = locationError ?? nearest.error ?? error;

  const guidance = (() => {
    if (loadError) return loadError;
    if (nothingUp) return NOTHING_UP;
    if (!bearing) return dataState;
    if (!above)
      return riseAt
        ? `Below your horizon. Rises at ${formatTime(riseAt.getTime())}`
        : "Below your horizon for the next 24 hours";
    if (sensorState === "denied")
      return "Sensors denied — use the numeric bearings";
    if (sensorState === "unavailable")
      // Motion working without a declination: the compass has no true north.
      return axes && declination === null
        ? "True north unavailable — use the numeric bearings"
        : "Sensors unavailable — use the numeric bearings";
    return pointing
      ? guidanceFor(pointing)
      : "Calibrating compass — numeric target below";
  })();

  useEffect(() => {
    if (!hapticsEnabled || !skyPointing) {
      wasAligned.current = false;
      return;
    }
    const distance = skyPointing.separation;
    const at = Date.now();
    if (aligned && !wasAligned.current) {
      lastPulseAt.current = at;
      successHaptic();
    } else if (
      !aligned &&
      distance < 35 &&
      at - lastPulseAt.current > (distance < 12 ? 1300 : 3000)
    ) {
      lastPulseAt.current = at;
      impactHaptic(distance < 12 ? "medium" : "light");
    }
    wasAligned.current = aligned;
  }, [aligned, hapticsEnabled, skyPointing]);

  const target: SkyTarget = {
    azimuth: bearing
      ? `${Math.round(bearing.azimuth)}° ${cardinalDirection(bearing.azimuth)}`
      : "—",
    elevation: bearing ? `${Math.round(bearing.elevation)}°` : "—",
    visible: !bearing
      ? "Unknown"
      : !above
        ? "Below horizon"
        : bearing.sunlit
          ? "Sunlit"
          : "In shadow",
  };

  // Where the back camera looks. Only the azimuth needs the declination.
  const look = axes ? lookDirection(axes, declination ?? 0) : null;
  const tilt = look ? Math.round(look.elevation) : null;

  return {
    eyebrow:
      noradId === null ? targetName : `${targetName} · NORAD ${noradId}`,
    targetName,
    satellites: [...choices, { id: NEAREST, label: "Nearest" }],
    selectedSatellite: nearestMode ? NEAREST : String(routeId),
    selectSatellite: (next: string) => router.setParams({ id: next }),
    aligned,
    guidance,
    target,
    pointerAngle: pointing?.turn ?? 0,
    heading:
      look && declination !== null
        ? `${Math.round(look.azimuth)}° ${cardinalDirection(look.azimuth)}`
        : "—",
    elevation:
      tilt === null ? "—" : `${Math.abs(tilt)}° ${tilt < 0 ? "down" : "up"}`,
    sensorsLive: reliable,
    statusLabel: reliable
      ? "Sensors live"
      : sensorState === "checking" || sensorState === "active"
        ? "Calibrating"
        : "Numeric mode",
    dataState:
      locationError ?? nearest.error ?? (nothingUp ? NOTHING_UP : dataState),
    locationBlocked,
    vibration: hapticsEnabled,
    setVibration: setHapticsEnabled,
    camera,
  };
}
