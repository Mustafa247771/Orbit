import { geodeticToScene } from "@/core/orbit/frames";
import type { Vec3 } from "@/core/orbit/types";
import {
  OBJECT_LABELS,
  type CatalogueObject,
} from "@/core/satellites/catalogueTypes";
import {
  CATALOGUE_MODES,
  matchesMode,
  type CatalogueMode,
} from "@/core/satellites/catalogueFilters";
import {
  satelliteFamily,
  type SatelliteFamily,
} from "@/core/satellites/family";
import { OrbitCatalogue } from "@/core/satellites/OrbitCatalogue";
import { useCallback, useMemo } from "react";
import { useDevicePreferences } from "@/viewmodels/useDevicePreferences";
import { useReduceMotion } from "@/viewmodels/useReduceMotion";
import type { SatelliteDetailsView } from "./formatDetails";
import { useCatalogue } from "./useCatalogue";
import { useGlobeMenu } from "./useGlobeMenu";
import { useObjectSearch } from "./useObjectSearch";
import { useOrbitPaths } from "./useOrbitPaths";
import { useGlobeDate } from "./useGlobeDate";
import { useSceneState } from "./useSceneState";
import { useSelection } from "./useSelection";
import { useTracking } from "./useTracking";
import { useUserLocation } from "./useUserLocation";
import { useUtcClock } from "./useUtcClock";
import { useVisibleObjects } from "./useVisibleObjects";

export type { SatelliteDetailsView, SatelliteFamily, Vec3 };
export type { FocusedState, SolarBodyState } from "./useSceneState";

// A little above the surface, so the marker is not buried in the Earth.
const USER_MARKER_RADIUS = 1.004;

function summary({ id, name, kind }: CatalogueObject) {
  return { id, name, kind, family: satelliteFamily(name) };
}

export function useEarthViewModel() {
  const {
    data,
    error: satelliteError,
    refreshing,
    retry: retrySatellites,
    status: satelliteStatus,
  } = useCatalogue();
  const {
    preferences,
    trackedIds,
    loaded: preferencesLoaded,
    error: preferenceError,
    notice: trackingNotice,
    saving: savingTracking,
    retry: retryTracking,
    changeMode: saveMode,
    toggleTracked: saveTracked,
  } = useTracking();
  const mode = preferences?.mode ?? null;
  const menu = useGlobeMenu();
  const { units } = useDevicePreferences();
  const reduceMotion = useReduceMotion();
  const getDate = useGlobeDate(reduceMotion);
  const utcTime = useUtcClock();
  const userLocation = useUserLocation();
  const userMarker = useMemo(
    () =>
      userLocation ? geodeticToScene(userLocation, USER_MARKER_RADIUS) : null,
    [userLocation],
  );

  const objects = useMemo(
    () => data.catalogue?.objects ?? [],
    [data.catalogue],
  );
  const catalogue = useMemo(() => new OrbitCatalogue(objects), [objects]);
  const brightIds = useMemo(
    () => new Set(data.catalogue?.brightIds ?? []),
    [data.catalogue],
  );
  const visibleObjects = useVisibleObjects(objects, mode, trackedIds, brightIds);
  const visibleSummaries = useMemo(
    () => visibleObjects.map(summary),
    [visibleObjects],
  );

  const { selectedId, details, selectSatellite, clearSelection } = useSelection(
    catalogue,
    getDate,
    units,
  );
  const selected = useMemo(() => {
    const item = selectedId === null ? null : catalogue.objects.get(selectedId);

    return item ? summary(item) : null;
  }, [selectedId, catalogue]);
  // The corner shortcuts step aside for the star menu and a selected object.
  const quickActionsHidden = menu.menuOpen || selected !== null;
  // Only a satellite gets its own 3D model; its dot is hidden while it shows.
  const focusedPayload =
    selected?.kind === "payload"
      ? { id: selected.id, family: selected.family }
      : null;

  const orbitPaths = useOrbitPaths(
    catalogue,
    visibleObjects,
    mode,
    selectedId,
    getDate,
    reduceMotion,
  );

  const satellites = useMemo(() => {
    if (selected && !visibleSummaries.some((item) => item.id === selected.id))
      return [...visibleSummaries, selected];

    return visibleSummaries;
  }, [visibleSummaries, selected]);

  const scene = useSceneState(catalogue, getDate);

  const changeMode = useCallback(
    async (mode: CatalogueMode) => {
      if (!(await saveMode(mode))) return;
      if (
        selectedId !== null &&
        !matchesMode(selectedId, mode, trackedIds, brightIds)
      )
        clearSelection();
    },
    [saveMode, selectedId, trackedIds, brightIds, clearSelection],
  );

  const toggleTracked = useCallback(
    async (id: number) => {
      if (!(await saveTracked(id))) return;
      if (trackedIds.has(id) && mode === "tracked" && selectedId === id)
        clearSelection();
    },
    [saveTracked, trackedIds, mode, selectedId, clearSelection],
  );

  const search = useObjectSearch(objects, mode, trackedIds, selectSatellite);
  const missingTracked = [...trackedIds].filter(
    (id) => !catalogue.objects.has(id),
  ).length;

  return {
    reduceMotion,
    utcTime,
    userMarker,
    satellites,
    orbitPaths,
    ...scene,
    selectedId,
    selected,
    focusedPayload,
    selectSatellite,
    clearSelection,
    details,
    ...menu,
    quickActionsHidden,
    getDate,
    satelliteStatus,
    satelliteError,
    refreshing,
    retrySatellites,
    retryTracking,
    catalogueMode: mode,
    modeOptions: CATALOGUE_MODES,
    preferencesLoaded,
    preferenceError,
    trackingNotice,
    savingTracking,
    changeMode,
    toggleTracked,
    trackedIds,
    ...search,
    missingTracked,
    selectedTracked: selectedId !== null && trackedIds.has(selectedId),
    selectedObjectLabel:
      selected && selected.kind !== "payload"
        ? OBJECT_LABELS[selected.kind]
        : undefined,
  };
}
