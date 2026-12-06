import { useFocusEffect } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { AppState } from "react-native";

import { addDays, easternToday, validateApodDate } from "../model/apodDates";
import { apodErrorMessage } from "../model/apodParsing";
import { loadDay, type ApodDayResult } from "../model/apodLoader";

const CLOCK_CHECK_MS = 60_000;

// `key` is the request the state belongs to; a different current key means loading.
type DayState = {
  key: string | null;
  result: ApodDayResult | null;
  error: string | null;
};

/** The selected APOD day: today in US Eastern, loading, fallback and navigation. */
export function useApodDay() {
  const [today, setToday] = useState(() => easternToday(new Date()));
  // Null follows today, so the picture changes by itself at midnight US Eastern.
  const [picked, setPicked] = useState<string | null>(null);
  const selected = picked ?? today;
  const [state, setState] = useState<DayState>({
    key: null,
    result: null,
    error: null,
  });
  const [refreshing, setRefreshing] = useState(false);
  const [dateError, setDateError] = useState<string | null>(null);
  const token = useRef(0);

  useFocusEffect(
    useCallback(() => {
      const sync = () => setToday(easternToday(new Date()));
      sync();
      const timer = setInterval(sync, CLOCK_CHECK_MS);
      const subscription = AppState.addEventListener("change", (appState) => {
        if (appState === "active") sync();
      });
      return () => {
        clearInterval(timer);
        subscription.remove();
      };
    }, []),
  );

  // Only the newest request may update the screen.
  const load = useCallback(
    (date: string, now: string, quiet: boolean, force: boolean) => {
      const mine = ++token.current;
      const key = `${date}|${now}`;
      loadDay(date, now, force).then(
        (result) => {
          if (mine !== token.current) return;
          setRefreshing(false);
          setState({ key, result, error: null });
        },
        (caught: unknown) => {
          if (mine !== token.current) return;
          setRefreshing(false);
          const error = apodErrorMessage(caught);
          setState((current) =>
            quiet && current.key === key && current.result
              ? { key, result: current.result, error }
              : { key, result: null, error },
          );
        },
      );
    },
    [],
  );

  const stop = useCallback(() => {
    token.current++;
  }, []);

  useEffect(() => {
    load(selected, today, false, false);
    return stop;
  }, [load, stop, selected, today]);

  const goToDate = useCallback(
    (date: string) => {
      const message = validateApodDate(date, today);
      setDateError(message);
      if (!message) setPicked(date.trim() === today ? null : date.trim());
    },
    [today],
  );

  const retry = useCallback(() => {
    setState((current) => ({ ...current, key: null }));
    load(selected, today, false, true);
  }, [load, selected, today]);
  const refresh = useCallback(() => {
    setRefreshing(true);
    load(selected, today, true, true);
  }, [load, selected, today]);

  const { result } = state;
  const loading = state.key !== `${selected}|${today}`;
  // When today's picture is missing the day before is shown; step back from that one.
  // While loading, `result` still belongs to the previous selection.
  const anchor =
    !loading && result?.fallbackFrom ? result.entry.date : selected;

  return {
    today,
    selected,
    loading,
    refreshing,
    entry: loading ? null : (result?.entry ?? null),
    source:
      loading || !result
        ? null
        : result.source === "cache"
          ? ("offline" as const)
          : ("live" as const),
    emptyError: loading || result ? null : state.error,
    notice: loading || !result ? null : (state.error ?? result.error),
    fallbackNotice:
      !loading && result?.fallbackFrom
        ? `Today's picture isn't out yet — showing ${result.entry.date}`
        : null,
    dateError,
    goToDate,
    goPrevious: () => goToDate(addDays(anchor, -1)),
    goNext: () => goToDate(addDays(selected, 1)),
    retry,
    refresh,
  };
}
