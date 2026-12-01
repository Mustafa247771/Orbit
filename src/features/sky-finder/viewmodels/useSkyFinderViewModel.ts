import { useEffect, useRef, useState } from "react";
import { useLocalSearchParams } from "expo-router";
import { cardinalDirection } from "@/core/orbit/observer";
import { angularDelta } from "@/core/orbit/angles";
import { impactHaptic, successHaptic } from "@/core/preferences";
import { useDeviceOrientation } from "./useDeviceOrientation";
import { useSatelliteBearing } from "./useSatelliteBearing";

export type SkyTarget = { azimuth: string; elevation: string; visible: string };

export function useSkyFinderViewModel() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const noradId =
    Number.isSafeInteger(Number(id)) && Number(id) > 0 ? Number(id) : 25544;
  const { bearing, targetName, dataState, locationBlocked } =
    useSatelliteBearing(noradId);
  const {
    heading: headingReading,
    elevation,
    sensorState,
  } = useDeviceOrientation();
  const heading = headingReading.degrees;
  const [hapticsEnabled, setHapticsEnabled] = useState(true);
  const wasAligned = useRef(false);
  const lastPulseAt = useRef(0);

  const reliable =
    sensorState === "active" &&
    headingReading.reference === "true" &&
    headingReading.calibrated;
  const azimuthDifference =
    bearing !== null && heading !== null
      ? angularDelta(heading, bearing.azimuth)
      : 0;
  const elevationDifference =
    bearing !== null && elevation !== null ? bearing.elevation - elevation : 0;
  const aligned = Boolean(
    reliable &&
    bearing &&
    bearing.elevation > 0 &&
    heading !== null &&
    elevation !== null &&
    Math.abs(azimuthDifference) < 6 &&
    Math.abs(elevationDifference) < 8,
  );
  const guidance = (() => {
    if (!bearing) return dataState;
    if (bearing.elevation < 0)
      return "Satellite is below your horizon right now";
    if (sensorState === "denied")
      return "Sensors denied — use the numeric bearings";
    if (sensorState === "unavailable")
      return "Sensors unavailable � use the numeric bearings";
    if (headingReading.reference === "magnetic")
      return "True north unavailable � use the numeric bearings";
    if (
      sensorState !== "active" ||
      !reliable ||
      heading === null ||
      elevation === null
    )
      return "Calibrating compass — numeric target below";
    if (aligned) return "Target aligned — look toward the sky";
    const turn =
      Math.abs(azimuthDifference) < 6
        ? "Hold this direction"
        : azimuthDifference > 0
          ? "Turn slowly right"
          : "Turn slowly left";
    const tilt =
      Math.abs(elevationDifference) < 8
        ? "hold tilt"
        : elevationDifference > 0
          ? "tilt upward"
          : "tilt downward";
    return `${turn} and ${tilt}`;
  })();

  useEffect(() => {
    if (
      !hapticsEnabled ||
      !reliable ||
      !bearing ||
      bearing.elevation < 0 ||
      heading === null ||
      elevation === null
    ) {
      wasAligned.current = false;
      return;
    }
    const distance = Math.hypot(azimuthDifference, elevationDifference);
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
  }, [
    aligned,
    hapticsEnabled,
    reliable,
    bearing,
    heading,
    elevation,
    azimuthDifference,
    elevationDifference,
  ]);

  const target: SkyTarget = {
    azimuth: bearing
      ? `${Math.round(bearing.azimuth)}° ${cardinalDirection(bearing.azimuth)}`
      : "—",
    elevation: bearing ? `${Math.round(bearing.elevation)}°` : "—",
    visible: !bearing
      ? "Unknown"
      : bearing.elevation < 0
        ? "Below horizon"
        : bearing.sunlit
          ? "Sunlit"
          : "In shadow",
  };
  return {
    noradId,
    targetName,
    aligned,
    guidance,
    target,
    pointerAngle: reliable ? azimuthDifference : 0,
    heading:
      heading === null
        ? "—"
        : `${Math.round(heading)}° ${cardinalDirection(heading)}${headingReading.reference === "magnetic" ? " (magnetic)" : ""}`,
    elevation: elevation === null ? "—" : `${Math.round(elevation)}° up`,
    sensorsLive: reliable && elevation !== null,
    statusLabel:
      reliable && elevation !== null
        ? "Sensors live"
        : sensorState === "checking" ||
            (sensorState === "active" && headingReading.reference === "true")
          ? "Calibrating"
          : "Numeric mode",
    dataState,
    locationBlocked,
    vibration: hapticsEnabled,
    setVibration: setHapticsEnabled,
  };
}
