import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import {
  formatDateTime,
  formatTime,
  pad2,
  splitDuration,
} from "@/core/time/format";
import type { Launch } from "../model/Launch";
import { addLaunchToCalendar } from "../model/launchCalendar";
import { getUpcomingLaunches } from "../model/LaunchService";

export type LaunchView = Launch & {
  month: string;
  day: string;
  time: string;
  target: string;
  secondsLeft: number;
  tMinus: string;
};

function toView(launch: Launch, now: number): LaunchView {
  const at = Date.parse(launch.net);
  const secondsLeft = Math.max(0, Math.floor((at - now) / 1000));
  const { days, hours, minutes } = splitDuration(secondsLeft);

  return {
    ...launch,
    month: new Date(at).toLocaleDateString([], { month: "short" }),
    day: String(new Date(at).getDate()),
    time: formatTime(at),
    target: formatDateTime(at),
    secondsLeft,
    tMinus: `T− ${days}d ${pad2(hours)}h ${pad2(minutes)}m`,
  };
}

export function useLaunchesViewModel() {
  const [launches, setLaunches] = useState<Launch[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [source, setSource] = useState<"live" | "cache">("live");
  const [now, setNow] = useState(() => Date.now());
  const [selected, setSelected] = useState<Launch | null>(null);
  const [addingCalendar, setAddingCalendar] = useState(false);
  const [calendarError, setCalendarError] = useState<string | null>(null);
  const latestRequest = useRef(0);

  const load = useCallback(async (force = false) => {
    const request = ++latestRequest.current;
    if (force) setRefreshing(true);
    else setLoading(true);
    try {
      const result = await getUpcomingLaunches(force);
      if (request !== latestRequest.current) return;
      setLaunches(result.launches);
      setSource(result.source);
      setError(null);
    } catch (caught) {
      if (request !== latestRequest.current) return;
      setError(
        caught instanceof Error ? caught.message : "Launch data is unavailable.",
      );
    } finally {
      if (request === latestRequest.current) {
        setLoading(false);
        setRefreshing(false);
      }
    }
  }, []);

  useEffect(() => {
    // Deferred so the load's state updates do not run inside the effect itself.
    const loadTimer = setTimeout(() => void load(), 0);
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => {
      clearTimeout(loadTimer);
      clearInterval(timer);
    };
  }, [load]);

  const views = useMemo(
    () => launches.map((launch) => toView(launch, now)),
    [launches, now],
  );

  const select = useCallback((launch: Launch | null) => {
    setSelected(launch);
    setCalendarError(null);
  }, []);

  const addToCalendar = useCallback(async () => {
    if (!selected || addingCalendar) return;
    setAddingCalendar(true);
    setCalendarError(null);
    try {
      await addLaunchToCalendar(selected);
    } catch (caught) {
      setCalendarError(
        caught instanceof Error
          ? caught.message
          : "Could not open the calendar editor.",
      );
    } finally {
      setAddingCalendar(false);
    }
  }, [selected, addingCalendar]);

  return {
    error,
    featured: views[0] ?? null,
    upcoming: views.slice(1),
    live: source === "live",
    loading,
    refresh: () => load(true),
    refreshing,
    selected,
    select,
    addToCalendar,
    addingCalendar,
    calendarError,
  };
}
