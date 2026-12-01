import { useEffect, useState } from "react";
import * as Location from "expo-location";
import { DeviceMotion } from "expo-sensors";
import { ensureLocationPermission } from "@/core/location/location";
import {
  NO_HEADING,
  readHeading,
  smoothElevation,
  smoothHeading,
  type Heading,
} from "../model/sensors";

export type SensorState = "checking" | "active" | "unavailable" | "denied";

const MOTION_INTERVAL_MS = 150;
const SENSOR_TIMEOUT_MS = 8000;

export function useDeviceOrientation() {
  const [heading, setHeading] = useState<Heading>(NO_HEADING);
  const [elevation, setElevation] = useState<number | null>(null);
  const [sensorState, setSensorState] = useState<SensorState>("checking");

  useEffect(() => {
    let active = true;
    let motion: { remove: () => void } | undefined;
    let compass: { remove: () => void } | undefined;

    async function start() {
      if (!(await DeviceMotion.isAvailableAsync())) return "unavailable";
      if (!(await DeviceMotion.requestPermissionsAsync()).granted)
        return "denied";
      await ensureLocationPermission();
      if (!active) return "checking";
      DeviceMotion.setUpdateInterval(MOTION_INTERVAL_MS);
      motion = DeviceMotion.addListener(({ rotation }) => {
        if (rotation && Number.isFinite(rotation.beta))
          setElevation((current) => smoothElevation(current, rotation.beta));
      });
      const watch = await Location.watchHeadingAsync(
        (reading) => {
          setHeading((current) => smoothHeading(current, readHeading(reading)));
          setSensorState("active");
        },
        () => setSensorState("unavailable"),
      );
      if (active) compass = watch;
      else watch.remove();
      return "checking";
    }

    start().then(
      (state) => {
        if (active && state !== "checking") setSensorState(state);
      },
      () => {
        if (active) setSensorState("unavailable");
      },
    );
    return () => {
      active = false;
      motion?.remove();
      compass?.remove();
    };
  }, []);

  // Without both readings soon, the screen falls back to numeric bearings.
  const waiting =
    (sensorState === "checking" || sensorState === "active") &&
    (heading.degrees === null || elevation === null);
  useEffect(() => {
    if (!waiting) return;
    const timer = setTimeout(
      () => setSensorState("unavailable"),
      SENSOR_TIMEOUT_MS,
    );
    return () => clearTimeout(timer);
  }, [waiting]);

  return { heading, elevation, sensorState };
}
