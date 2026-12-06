import { useEffect, useState } from "react";
import * as Location from "expo-location";
import { DeviceMotion } from "expo-sensors";
import { Platform } from "react-native";
import { ensureLocationPermission } from "@/core/location/location";
import { cameraAxes, smoothAxes, type Axes } from "../model/pointing";
import { declinationFrom, readHeading } from "../model/sensors";

export type SensorState = "checking" | "active" | "unavailable" | "denied";

const MOTION_INTERVAL_MS = 100;
const SENSOR_TIMEOUT_MS = 8000;

export function useDeviceOrientation() {
  const [axes, setAxes] = useState<Axes | null>(null);
  const [declination, setDeclination] = useState<number | null>(null);
  const [calibrated, setCalibrated] = useState(false);
  const [sensorState, setSensorState] = useState<SensorState>("checking");

  useEffect(() => {
    let active = true;
    let motion: { remove: () => void } | undefined;
    let compass: { remove: () => void } | undefined;
    let hasDeclination = false;
    // On iOS, yaw 0 means the device x axis (not its top) points north.
    const alphaOffset = Platform.OS === "ios" ? Math.PI / 2 : 0;

    async function start() {
      if (!(await DeviceMotion.isAvailableAsync())) return "unavailable";
      if (!(await DeviceMotion.requestPermissionsAsync()).granted)
        return "denied";
      await ensureLocationPermission();
      if (!active) return "checking";
      DeviceMotion.setUpdateInterval(MOTION_INTERVAL_MS);
      motion = DeviceMotion.addListener(({ rotation }) => {
        const next = rotation && cameraAxes(rotation, alphaOffset);
        if (next) setAxes((current) => smoothAxes(current, next));
      });
      // The compass heading follows the phone's top edge, so it is never used
      // as the pointing direction: only for declination and calibration.
      const watch = await Location.watchHeadingAsync(
        (reading) => {
          const next = declinationFrom(reading);
          if (next !== null) {
            hasDeclination = true;
            setDeclination(next);
          }
          setCalibrated(readHeading(reading).calibrated);
          if (hasDeclination) setSensorState("active");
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
    (axes === null || declination === null);
  useEffect(() => {
    if (!waiting) return;
    const timer = setTimeout(
      () => setSensorState("unavailable"),
      SENSOR_TIMEOUT_MS,
    );
    return () => clearTimeout(timer);
  }, [waiting]);

  return { axes, declination, calibrated, sensorState };
}
