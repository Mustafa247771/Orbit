import { useLocalSearchParams } from "expo-router";
import { useEffect, useRef, useState } from "react";

import { isPermissionBlocked } from "@/core/errors/permissionBlocked";
import { useBlockableError } from "@/viewmodels/useBlockableError";
import { getCurrentCoordinates, placeLabel, type Coordinates } from "@/core/location/location";
import { pickPhoto } from "@/core/media/pickPhoto";
import { formatDateTime } from "@/core/time/format";
import { lengthProblem } from "@/core/validation/length";
import { useAuthSession } from "@/features/auth/viewmodels/AuthProvider";
import { OBJECT_NAME_MIN } from "@/features/community/model/postValidation";
import { useAccountProfile } from "@/features/profile/viewmodels/ProfileProvider";
import { captionProblem } from "../model/captionValidation";
import { saveSighting } from "../model/LocalSightingRepository";
import { observedProblem, parseLocalDateTime, photoDetails } from "../model/photoDetails";
import type { SightingLocation, SightingVisibility } from "../model/Sighting";
import { trackedSatellites, type NamedSatellite } from "../model/trackedSatellites";
import {
  CAPTION_LIMIT,
  captionCounterText,
  locationRow,
  NAME_LIMIT,
  OBJECT_OPTIONS,
  observedText,
  saveAlert,
  SIGHTING_VISIBILITY_OPTIONS,
  visibilityHint,
  type SaveAlert,
} from "./sightingViews";

export type { SaveAlert, SightingVisibility };
export type ObjectKind = (typeof OBJECT_OPTIONS)[number]["value"];

/** The chip for a satellite that is not in the tracked list. */
const NOT_LISTED = "not-listed";

const message = (failure: unknown) =>
  failure instanceof Error
    ? failure.message
    : "Something went wrong. Please try again.";

async function placeAt({ latitude, longitude }: Coordinates): Promise<SightingLocation> {
  return {
    latitude,
    longitude,
    cityLabel: await placeLabel({ latitude, longitude }),
  };
}

/** The time of the sighting. A library photo's time can be corrected. */
type Observed = { at: number; editable: boolean; text: string };

const observedNow = (): Observed => ({ at: Date.now(), editable: false, text: "" });

export function useNewSightingViewModel() {
  const uid = useAuthSession().user?.uid ?? null;
  const { profile } = useAccountProfile();
  const [caption, setCaption] = useState("");
  const [kind, setKind] = useState<ObjectKind>(OBJECT_OPTIONS[0].value);
  const [satellites, setSatellites] = useState<NamedSatellite[]>([]);
  const [satelliteId, setSatelliteId] = useState(NOT_LISTED);
  const [customName, setCustomName] = useState("");
  const [nameError, setNameError] = useState<string>();
  // Null follows the Profile setting, which may arrive after the screen opens.
  const [chosenVisibility, setChosenVisibility] = useState<SightingVisibility | null>(null);
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [photoNotice, setPhotoNotice] = useState<string | null>(null);
  const [location, setLocation] = useState<SightingLocation | null>(null);
  const [savedPlaceId, setSavedPlaceId] = useState("");
  const [locating, setLocating] = useState(false);
  const [observed, setObserved] = useState(observedNow);
  const [observedError, setObservedError] = useState<string>();
  const [busyAction, setBusyAction] = useState<"camera" | "library" | "save" | null>(null);
  const { message: error, blocked: errorBlocked, show: setError } = useBlockableError();
  // Only the newest place request may answer; a slow GPS must not undo a later choice.
  const placeRequest = useRef(0);

  useEffect(() => {
    if (!uid) return;
    let active = true;
    trackedSatellites(uid).then(
      (list) => {
        if (active) setSatellites(list);
      },
      () => undefined,
    );
    return () => {
      active = false;
    };
  }, [uid]);

  const captionError = captionProblem(caption);
  const visibility = chosenVisibility ?? profile?.settings.sightingVisibility ?? "private";
  const tracked =
    kind === "satellite" ? satellites.find((item) => item.id === satelliteId) : undefined;
  const places = profile?.locations ?? [];

  function dropPlace() {
    placeRequest.current += 1;
    setLocating(false);
    setLocation(null);
    setSavedPlaceId("");
  }

  async function locate(read: () => Promise<SightingLocation>) {
    const request = ++placeRequest.current;
    setLocating(true);
    setError(null);
    try {
      const found = await read();
      if (request === placeRequest.current) setLocation(found);
    } catch (failure) {
      if (request === placeRequest.current) {
        setError(message(failure), isPermissionBlocked(failure));
      }
    } finally {
      if (request === placeRequest.current) setLocating(false);
    }
  }

  const currentPlace = async () => placeAt(await getCurrentCoordinates());

  async function attachCurrentLocation() {
    if (locating || busyAction === "save") return;
    setSavedPlaceId("");
    await locate(currentPlace);
  }

  async function attachSavedPlace(id: string) {
    const place = places.find((item) => item.id === id);
    if (!place || busyAction === "save") return;
    setSavedPlaceId(id);
    // The saved name can be a street address, so the city is looked up instead.
    await locate(() => placeAt(place));
  }

  async function choose(source: "camera" | "library") {
    if (busyAction) return;
    setBusyAction(source);
    setError(null);
    let place: (() => Promise<SightingLocation>) | null = null;
    try {
      // Cropping a library photo can drop the date stored in it.
      const photo = await pickPhoto(
        source,
        source === "camera"
          ? { allowsEditing: true, aspect: [4, 3], exif: false, quality: 0.85 }
          : { allowsEditing: false, exif: true, quality: 0.85 },
      );
      if (!photo) return;
      dropPlace();
      setPhotoUri(photo.uri);
      setObservedError(undefined);
      if (source === "camera") {
        setObserved(observedNow());
        setPhotoNotice(null);
        place = currentPlace;
      } else {
        const { takenAt, coordinates } = photoDetails(photo.exif);
        const at = takenAt ?? Date.now();
        setObserved({ at, editable: true, text: observedText(at) });
        setPhotoNotice(
          [
            takenAt === null
              ? "This photo has no date, so check the time below."
              : "Time read from the photo.",
            coordinates ? "" : "Choose where you saw it, or save without a place.",
          ]
            .filter(Boolean)
            .join(" "),
        );
        if (coordinates) place = () => placeAt(coordinates);
      }
    } catch (failure) {
      setError(message(failure), isPermissionBlocked(failure));
    } finally {
      setBusyAction(null);
    }
    if (place) await locate(place);
  }

  async function save(): Promise<SaveAlert | null> {
    if (busyAction || locating || captionError) return null;
    if (!uid || !photoUri) {
      setError(!uid ? "Sign in before saving a sighting." : "Add a photo before saving this sighting.");
      return null;
    }
    const typedName = customName.trim();
    const needsName = kind !== OBJECT_OPTIONS[0].value && !tracked;
    const badName = needsName
      ? (lengthProblem(typedName, { min: OBJECT_NAME_MIN, max: NAME_LIMIT, subject: "The name" }) ??
        undefined)
      : undefined;
    const badTime = observed.editable
      ? (observedProblem(observed.text, Date.now()) ?? undefined)
      : undefined;
    setNameError(badName);
    setObservedError(badTime);
    if (badName || badTime) {
      setError(badName ?? badTime ?? null);
      return null;
    }
    const object = tracked
      ? { objectId: tracked.id, objectName: tracked.name }
      : needsName
        ? { objectId: kind, objectName: typedName }
        : { objectId: OBJECT_OPTIONS[0].value, objectName: OBJECT_OPTIONS[0].name };

    setBusyAction("save");
    try {
      const at = observed.editable ? parseLocalDateTime(observed.text)! : observed.at;
      await saveSighting({
        ownerUid: uid,
        caption: caption.trim(),
        location,
        ...object,
        observedAt: new Date(at).toISOString(),
        sourcePhotoUri: photoUri,
        visibility,
      });
      setCaption("");
      setPhotoUri(null);
      setPhotoNotice(null);
      dropPlace();
      setChosenVisibility(null);
      setKind(OBJECT_OPTIONS[0].value);
      setSatelliteId(NOT_LISTED);
      setCustomName("");
      setObserved(observedNow());
      setError(null);
      return saveAlert(visibility);
    } catch (failure) {
      setError(message(failure));
      return null;
    } finally {
      setBusyAction(null);
    }
  }

  // The corner camera shortcut, pressed on this screen, sets a new `capture` value.
  const { capture } = useLocalSearchParams<{ capture?: string }>();
  const handledCapture = useRef(capture);
  useEffect(() => {
    if (!capture || capture === handledCapture.current) return;
    handledCapture.current = capture;
    void choose("camera");
    // eslint-disable-next-line react-hooks/exhaustive-deps -- runs once per new capture value
  }, [capture]);

  const saving = busyAction === "save";

  return {
    busy: busyAction !== null,
    takingPhoto: busyAction === "camera",
    choosingPhoto: busyAction === "library",
    locating,
    saving,
    saveDisabled: busyAction !== null || locating,
    saveLabel: saving ? "Saving…" : "Save sighting",
    statusLabel: saving ? "Saving" : "Draft",
    error,
    errorBlocked,
    photoUri,
    photoNotice,
    caption,
    captionCounter: captionCounterText(caption),
    captionLimit: CAPTION_LIMIT,
    captionError,
    setCaption,
    objectOptions: OBJECT_OPTIONS,
    kind,
    setKind: (value: ObjectKind) => {
      setKind(value);
      setNameError(undefined);
    },
    satelliteChips:
      kind === "satellite" && satellites.length > 0
        ? [
            ...satellites.map((item) => ({ id: item.id, label: item.name })),
            { id: NOT_LISTED, label: "Not listed" },
          ]
        : [],
    satelliteId: tracked ? tracked.id : NOT_LISTED,
    chooseSatellite: (id: string) => {
      setSatelliteId(id);
      setNameError(undefined);
    },
    nameLabel:
      kind === "25544" || tracked
        ? null
        : kind === "satellite"
          ? "Satellite name"
          : "What did you see?",
    customName,
    nameLimit: NAME_LIMIT,
    nameError,
    setCustomName: (value: string) => {
      setCustomName(value);
      setNameError(undefined);
    },
    observedLabel: formatDateTime(observed.at),
    observedEditable: observed.editable,
    observedValue: observed.text,
    observedError,
    setObservedValue: (text: string) => {
      setObserved((current) => ({
        ...current,
        text,
        at: parseLocalDateTime(text) ?? current.at,
      }));
      setObservedError(undefined);
    },
    locationRow: locationRow(location),
    hasLocation: location !== null,
    savedPlaces: places.map((place) => ({ id: place.id, label: place.name })),
    savedPlaceId,
    attachCurrentLocation,
    attachSavedPlace,
    clearLocation: dropPlace,
    visibility,
    visibilityOptions: SIGHTING_VISIBILITY_OPTIONS,
    visibilityHint: visibilityHint(visibility),
    setVisibility: setChosenVisibility,
    choosePhoto: () => choose("library"),
    takePhoto: () => choose("camera"),
    save,
  };
}
