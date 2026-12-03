import { satelliteDetails } from "@/core/orbit/details";
import { eciAxesToScene } from "@/core/orbit/frames";
import { createSunDirectionSampler } from "@/core/orbit/sun";
import type { Vec3 } from "@/core/orbit/types";
import {
  OBJECT_LABELS,
  type CatalogueObject,
} from "@/core/satellites/catalogueTypes";
import {
  matchesMode,
  type CatalogueMode,
} from "@/core/satellites/catalogueFilters";
import {
  satelliteFamily,
  type SatelliteFamily,
} from "@/core/satellites/family";
import { gstime } from "satellite.js";
import { OrbitCatalogue } from "@/core/satellites/OrbitCatalogue";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useDevicePreferences, useReduceMotion } from "@/core/preferences";
import { formatDetails, type SatelliteDetailsView } from "./formatDetails";
import { useCatalogue } from "./useCatalogue";
import { useGlobeMenu } from "./useGlobeMenu";
import { useGlobeShortcuts } from "./useGlobeShortcuts";
import { useObjectSearch } from "./useObjectSearch";
import { useOrbitPaths } from "./useOrbitPaths";
import { useGlobeDate } from "./useGlobeDate";
import { useTracking } from "./useTracking";
import { useUserLocation } from "./useUserLocation";

export type { SatelliteDetailsView, SatelliteFamily, Vec3 };

const DETAILS_REFRESH_MS = 1000;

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
  const userLocation = useUserLocation();
  const sampleSun = useMemo(() => createSunDirectionSampler(60_000), []);
  const [selectedId, setSelectedId] = useState<number | null>(null);

  const objects = useMemo(
    () => data.catalogue?.objects ?? [],
    [data.catalogue],
  );
  const catalogue = useMemo(() => new OrbitCatalogue(objects), [objects]);
  const brightIds = useMemo(
    () => new Set(data.catalogue?.brightIds ?? []),
    [data.catalogue],
  );
  const visibleObjects = useMemo(
    () =>
      objects.filter((item) =>
        matchesMode(item.id, mode, trackedIds, brightIds),
      ),
    [objects, mode, trackedIds, brightIds],
  );

  const visibleSummaries = useMemo(
    () => visibleObjects.map(summary),
    [visibleObjects],
  );
  const selected = useMemo(() => {
    const item = selectedId === null ? null : catalogue.objects.get(selectedId);

    return item ? summary(item) : null;
  }, [selectedId, catalogue]);
  const shortcuts = useGlobeShortcuts({
    signedIn: menu.canAccessMenu,
    menuOpen: menu.menuOpen,
    hasSelection: selected !== null,
    openLogin: menu.openLogin,
  });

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

  const [details, setDetails] = useState<SatelliteDetailsView | null>(null);

  const detailsFor = useCallback(
    (id: number) => {
      const satellite = catalogue.get(id);
      const raw = satellite ? satelliteDetails(satellite, getDate()) : null;

      return raw ? formatDetails(raw, units) : null;
    },
    [catalogue, units, getDate],
  );

  const selectSatellite = useCallback(
    (id: number) => {
      setSelectedId(id);
      setDetails(detailsFor(id));
    },
    [detailsFor],
  );

  const clearSelection = useCallback(() => {
    setSelectedId(null);
    setDetails(null);
  }, []);

  useEffect(() => {
    if (selectedId === null) return;

    const timer = setInterval(
      () => setDetails(detailsFor(selectedId)),
      DETAILS_REFRESH_MS,
    );

    return () => clearInterval(timer);
  }, [selectedId, detailsFor]);

  const getSunDirection = useCallback(
    () => eciAxesToScene(sampleSun(getDate())),
    [sampleSun, getDate],
  );
  const getEarthRotation = useCallback(() => gstime(getDate()), [getDate]);

  const getSatelliteState = useCallback(
    (id: number, date: Date) => catalogue.sceneState(id, date),
    [catalogue],
  );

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
    userLocation,
    satellites,
    orbitPaths,
    getSunDirection,
    getEarthRotation,
    orbitCatalogue: catalogue,
    selectedId,
    selected,
    selectSatellite,
    clearSelection,
    details,
    ...menu,
    ...shortcuts,
    getDate,
    satelliteStatus,
    satelliteError,
    refreshing,
    retrySatellites,
    retryTracking,
    getSatelliteState,
    catalogueMode: mode,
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
