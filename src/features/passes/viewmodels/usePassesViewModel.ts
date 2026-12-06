import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";

import { getElements } from "@/core/satellites/CatalogueRepository";
import { fromSatelliteElements } from "@/core/orbit/propagate";
import { useSatelliteChoices } from "@/viewmodels/useSatelliteChoices";
import { useAuthSession } from "@/features/auth/viewmodels/AuthProvider";
import { DEFAULT_ACCOUNT_SETTINGS } from "@/features/profile/model/Profile";
import { useAccountProfile } from "@/features/profile/viewmodels/ProfileProvider";
import { useNotificationSettings } from "@/features/profile/viewmodels/useNotificationSettings";
import { usePassLocations } from "./usePassLocations";
import {
  predictPasses,
  type PredictedPass,
} from "../model/PassPredictionService";
import { nextPassView, passDetailRows, passView } from "../model/passViews";
import { getCloudForecast } from "../model/WeatherService";

type PassResult = {
  key: string;
  passes: PredictedPass[];
  stale: boolean;
  warning: string | null;
  error: string | null;
  name: string | null;
};

export function usePassesViewModel() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const noradId =
    Number.isSafeInteger(Number(id)) && Number(id) > 0 ? Number(id) : 25544;
  const uid = useAuthSession().user?.uid ?? null;
  const satellites = useSatelliteChoices(uid, noradId);
  const account = useAccountProfile();
  const notifications = useNotificationSettings();
  const settings = account.profile?.settings ?? DEFAULT_ACCOUNT_SETTINGS;
  const locations = usePassLocations(account.profile);
  const { location } = locations;
  const [selectedPass, setSelectedPass] = useState<PredictedPass | null>(null);
  const [result, setResult] = useState<PassResult | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [visibleOnly, setVisibleOnly] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const { minElevation, maxCloud } = settings;
  const key = location
    ? `${noradId}|${location.latitude}|${location.longitude}|${minElevation}|${maxCloud}|${attempt}`
    : null;

  useEffect(() => {
    if (!location || !key) return;
    let current = true;
    const finish = (outcome: Omit<PassResult, "key">) => {
      if (current) setResult({ key, ...outcome });
    };
    Promise.all([getElements(noradId), getCloudForecast(location)]).then(
      ([ephemeris, weather]) => {
        const satellite = fromSatelliteElements(ephemeris.elements);
        finish({
          passes: predictPasses(satellite, location, weather, {
            minElevation,
            maxCloud,
          }),
          stale: ephemeris.stale,
          warning:
            weather === null
              ? "Cloud data is unavailable; optical visibility cannot be confirmed."
              : null,
          error: null,
          name: satellite.name ?? null,
        });
      },
      (caught: unknown) =>
        finish({
          passes: [],
          stale: false,
          warning: null,
          error:
            caught instanceof Error
              ? caught.message
              : "Could not calculate upcoming passes.",
          name: null,
        }),
    );
    return () => {
      current = false;
    };
  }, [key, noradId, location, minElevation, maxCloud]);

  const ready = result?.key === key ? result : null;
  const satelliteName =
    noradId === 25544
      ? "ISS"
      : (ready?.name ??
        satellites.find((choice) => choice.id === String(noradId))?.label ??
        "Satellite");
  const loading = key !== null && !ready;
  const passes = ready?.passes ?? [];
  const refresh = () => {
    setSelectedPass(null);
    setAttempt((value) => value + 1);
  };
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  const reminder = Boolean(account.profile?.settings.notifications.passAlerts);
  const leadTime = String(settings.leadMinutes);
  const future = passes.filter((pass) => pass.endAt > now);
  const displayed = visibleOnly
    ? future.filter((pass) => pass.opticallyVisible)
    : future;
  const next =
    future.find((pass) => pass.opticallyVisible) ?? future[0] ?? null;
  return {
    noradId,
    satelliteName,
    satellites,
    selectedSatellite: String(noradId),
    selectSatellite: (id: string) => {
      setSelectedPass(null);
      router.setParams({ id });
    },
    ...locations,
    selectedDetails: selectedPass
      ? {
          rows: passDetailRows(selectedPass),
          reason: selectedPass.reason,
          title: `Predicted ${satelliteName} pass`,
        }
      : null,
    openPass: setSelectedPass,
    closePass: () => setSelectedPass(null),
    warning: ready?.warning ?? null,
    loading,
    error: ready?.error ?? null,
    stale: ready?.stale ?? false,
    refresh,
    visibleOnly,
    setVisibleOnly,
    next,
    nextPass: next ? nextPassView(next) : null,
    secondsLeft: next
      ? Math.max(0, Math.floor((next.startAt - now) / 1000))
      : 0,
    upcoming: displayed.map((prediction) => ({
      ...passView(prediction),
      prediction,
    })),
    reminder,
    leadTime,
    reminderSubject:
      settings.observationMode === "telescope"
        ? "ISS or tracked satellite"
        : "ISS",
    reminderError: notifications.error,
    reminderBlocked: notifications.errorBlocked,
    setReminder: (enabled: boolean) =>
      void notifications.toggle("passAlerts", enabled),
    setLeadTime: (value: string) =>
      account.updateSettings({ leadMinutes: Number(value) }),
  };
}
