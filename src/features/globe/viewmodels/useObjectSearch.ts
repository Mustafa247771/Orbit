import {
  objectSearchResults,
  type CatalogueMode,
} from "@/core/satellites/catalogueFilters";
import {
  OBJECT_LABELS,
  type CatalogueObject,
} from "@/core/satellites/catalogueTypes";
import { useCallback, useMemo, useState } from "react";

/** One row of the search sheet, ready to show. */
export type SearchResultView = {
  id: number;
  name: string;
  /** What kind of object it is, or why it cannot be shown. */
  detail: string;
  available: boolean;
};

export function useObjectSearch(
  objects: CatalogueObject[],
  mode: CatalogueMode | null,
  trackedIds: ReadonlySet<number>,
  selectSatellite: (id: number) => void,
) {
  const [query, setQuery] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const searchResults = useMemo<SearchResultView[]>(
    () =>
      objectSearchResults(objects, query, mode, trackedIds).map((item) => ({
        id: item.id,
        name: item.name,
        detail: item.available
          ? OBJECT_LABELS[item.kind]
          : "Orbital data unavailable",
        available: item.available,
      })),
    [objects, query, mode, trackedIds],
  );
  const selectFromSearch = useCallback(
    (id: number) => {
      selectSatellite(id);
      setSearchOpen(false);
    },
    [selectSatellite],
  );

  return {
    query,
    setQuery,
    searchOpen,
    setSearchOpen,
    searchResults,
    selectFromSearch,
  };
}
