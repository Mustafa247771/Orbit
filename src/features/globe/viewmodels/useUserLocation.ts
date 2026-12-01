import { useEffect, useState } from "react";

import {
  canAskForLocation,
  ensureLocationPermission,
  getKnownCoordinates,
  type Coordinates,
} from "@/core/location/location";

/** Where the user is, for the globe marker. Asks once if the system still can; null otherwise. */
export function useUserLocation(): Coordinates | null {
  const [coordinates, setCoordinates] = useState<Coordinates | null>(null);

  useEffect(() => {
    let active = true;
    async function locate() {
      if (await canAskForLocation()) {
        // Declining just means no marker.
        await ensureLocationPermission().catch(() => undefined);
      }
      const known = await getKnownCoordinates();
      if (active && known) setCoordinates(known);
    }
    void locate();
    return () => {
      active = false;
    };
  }, []);

  return coordinates;
}
