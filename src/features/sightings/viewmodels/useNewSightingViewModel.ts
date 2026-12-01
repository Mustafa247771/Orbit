import { useState } from "react";

import { isPermissionBlocked } from "@/core/errors/permissionBlocked";
import { useBlockableError } from "@/core/errors/useBlockableError";
import { getCurrentCoordinates, placeLabel } from "@/core/location/location";
import { pickPhoto } from "@/core/media/pickPhoto";
import { formatDateTime } from "@/core/time/format";
import { useAuthSession } from "@/features/auth/viewmodels/AuthProvider";
import { captionProblem } from "../model/captionValidation";
import { saveSighting } from "../model/LocalSightingRepository";
import {
  SIGHTING_OBJECTS,
  type SightingLocation,
  type SightingVisibility,
} from "../model/Sighting";

const message = (failure: unknown) =>
  failure instanceof Error
    ? failure.message
    : "Something went wrong. Please try again.";

async function readCurrentLocation(): Promise<SightingLocation> {
  const coordinates = await getCurrentCoordinates();
  return {
    latitude: coordinates.latitude,
    longitude: coordinates.longitude,
    cityLabel: await placeLabel(coordinates),
  };
}

export function useNewSightingViewModel() {
  const uid = useAuthSession().user?.uid ?? null;
  const [caption, setCaption] = useState("");
  const [object, setObject] = useState<(typeof SIGHTING_OBJECTS)[number]>(
    SIGHTING_OBJECTS[0],
  );
  const [visibility, setVisibility] = useState<SightingVisibility>("private");
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [location, setLocation] = useState<SightingLocation | null>(null);
  const [observedAt, setObservedAt] = useState(() => Date.now());
  const [busyAction, setBusyAction] = useState<
    "camera" | "library" | "location" | "save" | null
  >(null);
  const { message: error, blocked: errorBlocked, show: setError } = useBlockableError();

  const captionError = captionProblem(caption);

  async function useCurrentLocation() {
    if (busyAction) return;
    setBusyAction("location");
    setError(null);
    try {
      setLocation(await readCurrentLocation());
    } catch (failure) {
      setError(message(failure), isPermissionBlocked(failure));
    } finally {
      setBusyAction(null);
    }
  }

  async function choose(source: "camera" | "library") {
    if (busyAction) return;
    setBusyAction(source);
    setError(null);
    try {
      const photo = await pickPhoto(source, {
        allowsEditing: true,
        aspect: [4, 3],
        exif: false,
        quality: 0.85,
      });
      if (!photo) return;
      setPhotoUri(photo.uri);
      setObservedAt(Date.now());
      setLocation(null);
      setBusyAction("location");
      setLocation(await readCurrentLocation());
    } catch (failure) {
      setError(message(failure), isPermissionBlocked(failure));
    } finally {
      setBusyAction(null);
    }
  }

  async function save() {
    if (busyAction || captionError) return null;
    if (!uid || !photoUri || !location) {
      setError(
        !uid
          ? "Sign in before saving a sighting."
          : !photoUri
            ? "Add a photo before saving this sighting."
            : "Attach your current location before saving this sighting.",
      );
      return null;
    }
    setBusyAction("save");
    try {
      const saved = await saveSighting({
        ownerUid: uid,
        caption: caption.trim(),
        location,
        objectId: object.value,
        objectName: object.name,
        observedAt: new Date(observedAt).toISOString(),
        sourcePhotoUri: photoUri,
        visibility,
      });
      setCaption("");
      setPhotoUri(null);
      setLocation(null);
      setVisibility("private");
      setObject(SIGHTING_OBJECTS[0]);
      setObservedAt(Date.now());
      setError(null);
      return saved;
    } catch (failure) {
      setError(message(failure));
      return null;
    } finally {
      setBusyAction(null);
    }
  }

  return {
    busy: busyAction !== null,
    takingPhoto: busyAction === "camera",
    choosingPhoto: busyAction === "library",
    locating: busyAction === "location",
    saving: busyAction === "save",
    caption,
    captionError,
    error,
    errorBlocked,
    location,
    object,
    photoUri,
    visibility,
    observedLabel: formatDateTime(observedAt),
    choosePhoto: () => choose("library"),
    takePhoto: () => choose("camera"),
    setObject: (value: string) => {
      if (!busyAction)
        setObject(
          SIGHTING_OBJECTS.find((choice) => choice.value === value) ??
            SIGHTING_OBJECTS[0],
        );
    },
    save,
    setCaption,
    setVisibility,
    useCurrentLocation,
  };
}
