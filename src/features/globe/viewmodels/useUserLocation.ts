import { useEffect, useState } from "react";
import { AppState } from "react-native";

import {
  canAskForLocation,
  ensureLocationPermission,
  getKnownCoordinates,
  type Coordinates,
} from "@/core/location/location";

/**
 * Where the user is, for the globe marker. Asks once if the system still can;
 * null otherwise. Coming back to the app looks again without asking, so
 * allowing location in Settings shows the marker.
 */
export function useUserLocation(): Coordinates | null {
  const [coordinates, setCoordinates] = useState<Coordinates | null>(null);

  useEffect(() => {
    let active = true;
    const look = async () => {
      const known = await getKnownCoordinates();
      if (active && known) setCoordinates(known);
    };
    async function locate() {
      if (await canAskForLocation()) {
        // Declining just means no marker.
        await ensureLocationPermission().catch(() => undefined);
      }
      await look();
    }
    void locate();

    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") void look();
    });
    return () => {
      active = false;
      subscription.remove();
    };
  }, []);

  return coordinates;
}
