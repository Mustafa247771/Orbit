import Constants from "expo-constants";
import { useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";

import { formatMonthYear } from "@/core/time/format";
import { useRankSummary } from "@/features/achievements/viewmodels/useRankSummary";
import { useAuthSession } from "@/features/auth/viewmodels/AuthProvider";
import { useLogoutViewModel } from "@/features/auth/viewmodels/useLogoutViewModel";
import { listSightings } from "@/features/sightings/model/LocalSightingRepository";
import { DEFAULT_ACCOUNT_SETTINGS, type ObservationMode } from "../model/Profile";
import { handleOf, initialsOf, nameOf } from "../model/profileNames";
import { useAccountProfile } from "./ProfileProvider";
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
  const { rank, badgesEarned } = useRankSummary();
  const uid = user?.uid;
  const [sightingCount, setSightingCount] = useState(0);

  useFocusEffect(
    useCallback(() => {
      if (!uid) return setSightingCount(0);
      listSightings(uid).then(
        (sightings) => setSightingCount(sightings.length),
        () => setSightingCount(0),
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
    { label: "Sightings", value: String(sightingCount) },
    { label: "Badges", value: String(badgesEarned) },
  ];

  return {
    hero,
    signOut: logout.logout,
    signingOut: logout.busy,
    accountError: logout.error,
    loading: account.loading,
    storageError: account.error,
    storageNotice: account.notice,
    stats,
    edit,
    avatar,
    locationManager,
    manageLocations,
    deleteAccount,
    notifications,
    settings,
    changeLeadTime: (leadMinutes: number) => account.updateSettings({ leadMinutes }),
    changeObservationMode: (observationMode: ObservationMode) =>
      account.updateSettings({ observationMode }),
    version: Constants.expoConfig?.version ?? "",
  };
}
