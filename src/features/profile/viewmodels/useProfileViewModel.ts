import Constants from "expo-constants";
import { useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";

import { formatMonthYear } from "@/core/time/format";
import { useRankSummary } from "@/features/achievements/viewmodels/useRankSummary";
import { useAuthSession } from "@/features/auth/viewmodels/AuthProvider";
import { useLogoutViewModel } from "@/features/auth/viewmodels/useLogoutViewModel";
import { listSightings } from "@/features/sightings/model/LocalSightingRepository";
import { VISIBILITY_OPTIONS, type SightingVisibility } from "@/features/sightings/model/Sighting";
import { DEFAULT_ACCOUNT_SETTINGS, type ObservationMode } from "../model/Profile";
import { handleOf, initialsOf, nameOf } from "../model/profileNames";
import { useAccountProfile } from "./ProfileProvider";
import {
  LEAD_TIME_SEGMENTS,
  NAME_MAX,
  notificationRows,
  OBSERVATION_MODE_SEGMENTS,
} from "./profileViews";
import { useNotificationPermission } from "./useNotificationPermission";
import { useAvatarViewModel } from "./useAvatarViewModel";
import { useDeleteAccountViewModel } from "./useDeleteAccountViewModel";
import { useEditProfileViewModel } from "./useEditProfileViewModel";
import { useLocationsViewModel } from "./useLocationsViewModel";
import { useManageLocations } from "./useManageLocations";
import { useNotificationSettings } from "./useNotificationSettings";

export function useProfileViewModel() {
  const logout = useLogoutViewModel();
  const { user } = useAuthSession();
  const account = useAccountProfile();
  const edit = useEditProfileViewModel();
  const avatar = useAvatarViewModel();
  const locationManager = useLocationsViewModel();
  const manageLocations = useManageLocations();
  const deleteAccount = useDeleteAccountViewModel();
  const notifications = useNotificationSettings();
  const permission = useNotificationPermission(notifications.settings);
  const { rank, badgesEarned } = useRankSummary();
  const uid = user?.uid;
  // Null when the journal cannot be read: "0" would claim there is nothing in it.
  const [sightingCount, setSightingCount] = useState<number | null>(0);

  useFocusEffect(
    useCallback(() => {
      if (!uid) return setSightingCount(0);
      listSightings(uid).then(
        (sightings) => setSightingCount(sightings.length),
        () => setSightingCount(null),
      );
    }, [uid]),
  );

  const name = user ? nameOf(user) : "Observer";
  const settings = account.profile?.settings ?? DEFAULT_ACCOUNT_SETTINGS;
  const defaultCity = account.defaultLocation?.name ?? null;

  const hero = {
    name,
    handle: user ? handleOf(user) : "observer",
    initials: initialsOf(name),
    rank,
    city: defaultCity,
    since: user?.createdAt ? formatMonthYear(user.createdAt) : null,
  };

  const stats = [
    { label: "Sightings", value: sightingCount === null ? "—" : String(sightingCount) },
    { label: "Badges", value: String(badgesEarned) },
  ];

  return {
    hero,
    signOut: logout.logout,
    signingOut: logout.busy,
    accountError: logout.error,
    loading: account.loading,
    // Set instead of the settings sections: their values would only be defaults.
    loadError: account.loadFailed ? account.error : null,
    reload: account.reload,
    storageError: account.loadFailed ? null : account.error,
    storageNotice: account.error ? null : account.notice,
    stats,
    edit: { ...edit, nameMax: NAME_MAX },
    avatar,
    locationManager,
    manageLocations,
    deleteAccount,
    notifications: {
      switches: notificationRows(notifications.settings),
      onToggle: notifications.toggle,
      error: notifications.error ?? permission.notice,
      errorBlocked: notifications.error ? notifications.errorBlocked : permission.blocked,
      observationMode: settings.observationMode,
      observationModeOptions: OBSERVATION_MODE_SEGMENTS,
      onChangeObservationMode: (observationMode: ObservationMode) =>
        account.updateSettings({ observationMode }),
      leadTime: String(settings.leadMinutes),
      leadTimeOptions: LEAD_TIME_SEGMENTS,
      onChangeLeadTime: (minutes: string) =>
        account.updateSettings({ leadMinutes: Number(minutes) }),
    },
    sightings: {
      visibility: settings.sightingVisibility,
      options: VISIBILITY_OPTIONS,
      change: (sightingVisibility: SightingVisibility) =>
        account.updateSettings({ sightingVisibility }),
    },
    version: Constants.expoConfig?.version ?? "",
  };
}
