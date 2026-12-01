import { eciToScene } from "@/core/orbit/frames";
import { orbitPathEci } from "@/core/orbit/propagate";
import type { Vec3 } from "@/core/orbit/types";
import type { CatalogueMode } from "@/core/satellites/catalogueFilters";
import type { CatalogueObject } from "@/core/satellites/catalogueTypes";
import type { OrbitCatalogue } from "@/core/satellites/OrbitCatalogue";
import { useEffect, useMemo, useState } from "react";

const PATH_REFRESH_MS = 10 * 60 * 1000;
const PATH_STEPS = 180;

function pathOf(catalogue: OrbitCatalogue, id: number, start: Date) {
  const satellite = catalogue.get(id);
  return satellite
    ? orbitPathEci(satellite, start, PATH_STEPS).map(eciToScene)
    : null;
}

export function useOrbitPaths(
  catalogue: OrbitCatalogue,
  visibleObjects: CatalogueObject[],
  mode: CatalogueMode | null,
  selectedId: number | null,
  getDate: () => Date,
  reduceMotion: boolean,
) {
  const [start, setStart] = useState(getDate);
  useEffect(() => {
    if (reduceMotion) return;
    const timer = setInterval(() => setStart(getDate()), PATH_REFRESH_MS);
    return () => clearInterval(timer);
  }, [reduceMotion, getDate]);

  // Selecting a satellite must not rebuild every path of the mode.
  const modePaths = useMemo(() => {
    const paths: Record<number, Vec3[]> = {};
    if (mode !== "bright" && mode !== "tracked") return paths;
    for (const { id } of visibleObjects) {
      const path = pathOf(catalogue, id, start);
      if (path) paths[id] = path;
    }
    return paths;
  }, [catalogue, visibleObjects, mode, start]);

  const selectedPath = useMemo(
    () =>
      selectedId === null || selectedId in modePaths
        ? null
        : pathOf(catalogue, selectedId, start),
    [catalogue, modePaths, selectedId, start],
  );

  return useMemo(
    () =>
      selectedId !== null && selectedPath
        ? { ...modePaths, [selectedId]: selectedPath }
        : modePaths,
    [modePaths, selectedId, selectedPath],
  );
}
