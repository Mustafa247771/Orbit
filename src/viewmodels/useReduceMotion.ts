import { useReducedMotion } from "react-native-reanimated";

import { useDevicePreferences } from "./useDevicePreferences";

/** True when the system or the in-app setting asks for less motion. */
export function useReduceMotion(): boolean {
  const system = useReducedMotion();
  return useDevicePreferences().reduceMotion || system;
}
