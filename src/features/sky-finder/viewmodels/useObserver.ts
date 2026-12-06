import { useEffect, useState } from "react";
import { isPermissionBlocked } from "@/core/errors/permissionBlocked";
import {
  getCurrentCoordinates,
  type CurrentCoordinates,
} from "@/core/location/location";

type ObserverState = {
  observer: CurrentCoordinates | null;
  error: string | null;
  locationBlocked: boolean;
};

/** One GPS fix for the whole screen. */
export function useObserver() {
  const [state, setState] = useState<ObserverState>({
    observer: null,
    error: null,
    locationBlocked: false,
  });

  useEffect(() => {
    let active = true;
    getCurrentCoordinates().then(
      (observer) => {
        if (active)
          setState({ observer, error: null, locationBlocked: false });
      },
      (error: unknown) => {
        if (active)
          setState({
            observer: null,
            error:
              error instanceof Error
                ? error.message
                : "Satellite bearings unavailable.",
            locationBlocked: isPermissionBlocked(error),
          });
      },
    );
    return () => {
      active = false;
    };
  }, []);

  return state;
}
