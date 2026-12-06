import {
  matchesMode,
  type CatalogueMode,
} from "@/core/satellites/catalogueFilters";
import type { CatalogueObject } from "@/core/satellites/catalogueTypes";
import { useMemo } from "react";

const NONE: ReadonlySet<number> = new Set();

/**
 * The objects the current mode shows. Only the set the mode reads counts as an
 * input: tracking an object in "All" or "Bright" must not hand back a new list,
 * which would rebuild every dot on the globe.
 */
export function useVisibleObjects(
  objects: CatalogueObject[],
  mode: CatalogueMode | null,
  trackedIds: ReadonlySet<number>,
  brightIds: ReadonlySet<number>,
): CatalogueObject[] {
  const tracked = mode === "tracked" ? trackedIds : NONE;
  const bright = mode === "bright" ? brightIds : NONE;

  return useMemo(
    () => objects.filter((item) => matchesMode(item.id, mode, tracked, bright)),
    [objects, mode, tracked, bright],
  );
}
