import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AppState } from "react-native";

import { useBlockableError } from "@/viewmodels/useBlockableError";
import {
  addLaunchToCalendar,
  CalendarAccessError,
  calendarKeepsAlarm,
} from "../model/launchCalendar";
import { launchErrorMessage } from "../model/launchErrors";
import { upcomingLaunches } from "../model/launchMapping";
import {
  getUpcomingLaunches,
  type UpcomingLaunches,
} from "../model/LaunchService";
import {
  launchView,
  savedCopyNotice,
  sourceTag,
  upcomingTitle,
} from "./launchViews";
import { useLaunchReminders } from "./useLaunchReminders";

export type { LaunchView } from "./launchViews";

// A little over the cache lifetime, so an automatic reload does reach the API.
const AUTO_REFRESH_MS = 16 * 60 * 1000;

/** "quiet" is an automatic reload: no spinner. */
type LoadMode = "first" | "pull" | "quiet";

/**
 * `linkedId` is the launch a tapped reminder asks for; `onLinkHandled` clears it
 * so the same reminder can open it again.
 */
export function useLaunchesViewModel(linkedId?: string, onLinkHandled?: () => void) {
  const [data, setData] = useState<UpcomingLaunches | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [linkNotice, setLinkNotice] = useState<string | null>(null);
  const [addingCalendar, setAddingCalendar] = useState(false);
  const calendarError = useBlockableError();
  const showCalendarError = calendarError.show;
  const latestRequest = useRef(0);
  const lastAttempt = useRef(0);
  const reminders = useLaunchReminders(data?.launches ?? null);

  const load = useCallback(async (mode: LoadMode) => {
    const request = ++latestRequest.current;
    lastAttempt.current = Date.now();
    if (mode === "pull") setRefreshing(true);
    if (mode === "first") setLoading(true);
    try {
      const result = await getUpcomingLaunches(mode === "pull");
      if (request !== latestRequest.current) return;
      setData(result);
      setNow(Date.now());
      setError(null);
    } catch (caught) {
      if (request !== latestRequest.current) return;
      setError(launchErrorMessage(caught));
    } finally {
      if (request === latestRequest.current) {
        setLoading(false);
        setRefreshing(false);
      }
    }
  }, []);

  useEffect(() => {
    // Deferred so the load's state updates do not run inside the effect itself.
    const firstLoad = setTimeout(() => void load("first"), 0);
    const tick = setInterval(() => {
      setNow(Date.now());
      if (Date.now() - lastAttempt.current >= AUTO_REFRESH_MS) void load("quiet");
    }, 1000);
    const appState = AppState.addEventListener("change", (state) => {
      if (state === "active") void load("quiet");
    });
    return () => {
      clearTimeout(firstLoad);
      clearInterval(tick);
      appState.remove();
    };
  }, [load]);

  const select = useCallback(
    (id: string | null) => {
      setSelectedId(id);
      setLinkNotice(null);
      showCalendarError(null);
    },
    [showCalendarError],
  );

  useEffect(() => {
    if (!linkedId || !data) return;
    const timer = setTimeout(() => {
      const found = data.launches.some((launch) => launch.id === linkedId);
      select(found ? linkedId : null);
      if (!found) setLinkNotice("That launch is no longer in the upcoming list.");
      onLinkHandled?.();
    }, 0);
    return () => clearTimeout(timer);
  }, [linkedId, data, select, onLinkHandled]);

  // Filtered again as time passes, so a launch leaves the list while it is open.
  const views = useMemo(
    () =>
      upcomingLaunches(data?.launches ?? [], now).map((launch) =>
        launchView(launch, now, calendarKeepsAlarm()),
      ),
    [data, now],
  );
  const featured = views[0] ?? null;
  const upcoming = views.slice(1);
  const failure = error ?? (data?.failure ? launchErrorMessage(data.failure) : null);

  const addToCalendar = async () => {
    const launch = data?.launches.find((item) => item.id === selectedId);
    if (!launch || addingCalendar) return;
    setAddingCalendar(true);
    showCalendarError(null);
    try {
      await addLaunchToCalendar(launch);
    } catch (caught) {
      showCalendarError(
        caught instanceof Error ? caught.message : "Could not open the calendar editor.",
        caught instanceof CalendarAccessError && caught.blocked,
      );
    } finally {
      setAddingCalendar(false);
    }
  };

  return {
    featured,
    upcoming,
    upcomingTitle: upcomingTitle(upcoming.length),
    sourceTag: data ? sourceTag(data.fetchedAt, failure !== null) : null,
    notice: data && featured && failure ? savedCopyNotice(failure, data.fetchedAt) : null,
    linkNotice,
    emptyState: featured
      ? null
      : {
          title: failure ? "Launch data unavailable" : "No upcoming launches",
          message: failure ?? "Pull down to check again.",
        },
    reminderNotice: reminders.notice,
    reminderBlocked: reminders.blocked,
    loading,
    refresh: () => void load("pull"),
    refreshing,
    selected: views.find((view) => view.id === selectedId) ?? null,
    select,
    addToCalendar,
    addingCalendar,
    calendarError: calendarError.message,
    calendarBlocked: calendarError.blocked,
  };
}
