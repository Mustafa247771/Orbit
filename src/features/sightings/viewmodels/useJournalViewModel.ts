import { useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";

import { useAuthSession } from "@/features/auth/viewmodels/AuthProvider";
import { publishedIds } from "@/features/community/model/publishLedger";
import { deleteSighting, listSightings } from "../model/LocalSightingRepository";
import { journalEntry, type JournalEntry } from "./sightingViews";

export type { JournalEntry };

export function useJournalViewModel() {
  const uid = useAuthSession().user?.uid ?? null;
  const [entries, setEntries] = useState<JournalEntry[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!uid) return;
    try {
      const sightings = await listSightings(uid);
      const shared = new Set(await publishedIds(uid).catch(() => []));
      setEntries(sightings.map((item) => journalEntry(item, shared.has(item.id))));
      setError(null);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Your journal could not be read.");
    }
  }, [uid]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  async function remove(id: string) {
    if (!uid) return;
    try {
      await deleteSighting(uid, id);
      await load();
    } catch {
      setError("That sighting could not be deleted. Try again.");
    }
  }

  const count = entries?.length ?? 0;
  return {
    entries: entries ?? [],
    loading: entries === null && error === null,
    countLabel: `${count} ${count === 1 ? "sighting" : "sightings"}`,
    empty: entries !== null && count === 0,
    error,
    reload: () => void load(),
    remove: (id: string) => void remove(id),
  };
}
