import { useCallback, useEffect, useMemo, useState } from "react";

import { isPermissionBlocked } from "@/core/errors/permissionBlocked";
import { useBlockableError } from "@/core/errors/useBlockableError";
import { getCurrentCoordinates } from "@/core/location/location";
import type { ObserverLocation } from "@/core/orbit/observer";
import type { AccountProfile } from "@/features/profile/model/Profile";
import { pickPassLocation } from "../model/passLocation";

type PassLocation = ObserverLocation & { id: string; label: string };

export function usePassLocations(profile: AccountProfile | null) {
  const [gps, setGps] = useState<PassLocation | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const { message, blocked, show: setMessage } = useBlockableError();
  const [locating, setLocating] = useState(true);
  const [attempt, setAttempt] = useState(0);
  const saved = pickPassLocation(profile);
  const locations = useMemo(
    () => [
      ...(gps ? [gps] : []),
      ...(profile?.locations ?? []).map((place) => ({
        ...place,
        label: place.name,
      })),
    ],
    [gps, profile?.locations],
  );
  const location =
    locations.find((place) => place.id === selected) ??
    gps ??
    locations.find((place) => place.id === saved?.id) ??
    null;

  useEffect(() => {
    let current = true;
    getCurrentCoordinates()
      .then((coordinates) => {
        if (!current) return;
        setGps({ ...coordinates, id: "gps", label: "Current location (GPS)" });
        setMessage(null);
      })
      .catch((failure: unknown) => {
        if (current)
          setMessage(
            failure instanceof Error
              ? failure.message
              : "GPS unavailable. Select a saved location.",
            isPermissionBlocked(failure),
          );
      })
      .finally(() => {
        if (current) setLocating(false);
      });
    return () => {
      current = false;
    };
  }, [attempt, setMessage]);

  const retryLocation = useCallback(() => {
    setLocating(true);
    setAttempt((value) => value + 1);
  }, []);
  const nextLocation = () => {
    if (!locations.length) {
      retryLocation();
      return;
    }
    const index = locations.findIndex((place) => place.id === location?.id);
    setSelected(locations[(index + 1) % locations.length].id);
  };
  return {
    location,
    locationMessage: message,
    locationBlocked: blocked,
    locating,
    retryLocation,
    nextLocation,
  };
}
