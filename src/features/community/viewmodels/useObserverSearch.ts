import { useState } from "react";

import { communityErrorMessage } from "../model/communityErrors";
import type { Observer } from "../model/communityTypes";
import { searchObservers } from "../model/FirestoreCommunityRepository";
import { validateObserverSearch } from "../model/searchValidation";

type Following = {
  ready: boolean;
  error: string | null;
  toggle: (uid: string) => void;
};

// The outcome of one search; it only shows while the box still holds that query.
type Search = {
  query: string;
  loading: boolean;
  observers: Observer[] | null;
  error: string | null;
};

export function useObserverSearch(uid: string | null, following: Following) {
  const [visible, setVisible] = useState(false);
  const [query, setQuery] = useState("");
  const [search, setSearch] = useState<Search | null>(null);
  const [inputError, setInputError] = useState<string | null>(null);

  const trimmed = query.trim();
  const current = search?.query === trimmed ? search : null;

  const run = async () => {
    const problem = validateObserverSearch(query);
    setInputError(problem);
    if (problem) return;
    if (!uid) {
      setInputError("Sign in to find observers.");
      return;
    }
    const settle = (change: Partial<Search>) =>
      setSearch((latest) =>
        latest?.query === trimmed ? { ...latest, loading: false, ...change } : latest,
      );
    setSearch({ query: trimmed, loading: true, observers: null, error: null });
    try {
      const observers = await searchObservers(trimmed);
      settle({ observers: observers.filter((observer) => observer.uid !== uid) });
    } catch (failure) {
      settle({ error: communityErrorMessage(failure) });
    }
  };

  return {
    toggleFollow: following.toggle,
    followError: following.error,
    followingReady: following.ready,
    visible,
    query,
    results: current?.observers ?? [],
    loading: current?.loading ?? false,
    searched: current?.observers != null,
    error: inputError ?? current?.error ?? null,
    open: () => setVisible(true),
    close: () => setVisible(false),
    setQuery: (value: string) => {
      setQuery(value);
      setInputError(null);
    },
    search: () => void run(),
  };
}
