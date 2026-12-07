import { usePathname } from "expo-router";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { AppState } from "react-native";

import {
  createTrailingThrottle,
  type TrailingThrottle,
} from "@/core/async/trailingThrottle";
import {
  enqueueNotificationUpdate,
  presentNotification,
  requestNotificationAccess,
} from "@/core/notifications/NotificationService";
import { useAuthSession } from "@/features/auth/viewmodels/AuthProvider";
import { useAccountProfile } from "@/features/profile/viewmodels/ProfileProvider";
import type {
  AchievementStats,
  Badge,
  BadgeId,
  EarnedBadges,
  Rank,
} from "../model/Achievement";
import { readAchievements, writeAchievements } from "../model/AchievementRepository";
import { loadAchievementStats } from "../model/achievementStats";
import {
  badgeAlert,
  EMPTY_STATS,
  evaluateBadges,
  rankFor,
  sameStats,
  totalXp,
} from "../model/badges";

const THROTTLE_MS = 15_000;
const LOAD_FAILED = "Your achievements could not be loaded. Check your connection and try again.";
const PARTIAL = "Some progress could not be refreshed, so you may see your last saved numbers.";

type Progress = {
  uid: string;
  badges: Badge[];
  earned: EarnedBadges;
  stats: AchievementStats;
};

type AchievementsValue = {
  badges: Badge[];
  rank: Rank;
  xp: number;
  stats: AchievementStats;
  earnedCount: number;
  loading: boolean;
  error: string | null;
  warning: string | null;
  refresh: () => void;
};

const EMPTY_BADGES = evaluateBadges(EMPTY_STATS, {}, new Date(0)).badges;
const NO_BADGES: EarnedBadges = {};

const AchievementsContext = createContext<AchievementsValue | null>(null);

export function AchievementsProvider({ children }: { children: ReactNode }) {
  const uid = useAuthSession().user?.uid ?? null;
  const pathname = usePathname();
  const { profile } = useAccountProfile();
  const profileReady = profile !== null;
  const badgeAlertsOn = profile?.settings.notifications.badges ?? true;
  const [progress, setProgress] = useState<Progress | null>(null);
  const [problem, setProblem] = useState<{ uid: string; message: string } | null>(null);
  const throttle = useRef<TrailingThrottle | null>(null);
  const alertsOn = useRef(badgeAlertsOn);
  // Badge ids already announced this session, so a re-run never repeats one.
  const notified = useRef(new Set<string>());

  useEffect(() => {
    alertsOn.current = badgeAlertsOn;
  }, [badgeAlertsOn]);

  useEffect(() => {
    if (!uid || !profileReady) return;
    let cancelled = false;
    let shown = false;

    async function evaluate(currentUid: string) {
      const read = await readAchievements(currentUid);
      if (cancelled) return;
      // Defaults are not the account's data: never show, save or announce them.
      if (!read.initialized) {
        setProblem({ uid: currentUid, message: LOAD_FAILED });
        return;
      }

      const { stats, complete } = await loadAchievementStats(currentUid, read.value.stats);
      if (cancelled) return;
      const result = evaluateBadges(stats, read.value.earned, new Date());
      const changed = result.newlyEarned.length > 0 || !sameStats(stats, read.value.stats);

      let saved: BadgeId[] = [];
      let saveFailed = false;
      if (changed) {
        try {
          await writeAchievements(currentUid, { earned: result.earned, stats });
          saved = result.newlyEarned;
        } catch {
          saveFailed = true;
        }
      }
      if (cancelled) return;

      setProblem(saveFailed || !complete ? { uid: currentUid, message: PARTIAL } : null);
      setProgress({ uid: currentUid, badges: result.badges, earned: result.earned, stats });
      shown = true;

      const fresh = saved.filter((id) => !notified.current.has(`${currentUid}/${id}`));
      const alert = alertsOn.current ? badgeAlert(fresh) : null;
      if (!alert) return;
      fresh.forEach((id) => notified.current.add(`${currentUid}/${id}`));
      // Asks here if the system still can: the badge is already saved, so this
      // is the only chance to announce it.
      const { allowed } = await requestNotificationAccess();
      if (!allowed || cancelled) return;
      await enqueueNotificationUpdate(() =>
        presentNotification({ ...alert, href: "/achievements" }),
      );
    }

    // The throttle swallows failures; without a problem set, a failed first run
    // would leave the screen loading with no retry button.
    const next = createTrailingThrottle(
      () =>
        evaluate(uid).catch(() => {
          if (!cancelled && !shown) setProblem({ uid, message: LOAD_FAILED });
        }),
      THROTTLE_MS,
    );
    throttle.current = next;
    next.trigger();
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") next.trigger();
    });

    return () => {
      cancelled = true;
      next.cancel();
      subscription.remove();
      throttle.current = null;
    };
  }, [uid, profileReady]);

  useEffect(() => {
    throttle.current?.trigger();
  }, [pathname]);

  // Stable identity: the screen refreshes on focus and must not loop on re-renders.
  const refresh = useCallback(() => throttle.current?.runNow(), []);
  const current = progress?.uid === uid ? progress : null;
  const earned = current?.earned ?? NO_BADGES;
  const message = problem?.uid === uid ? problem.message : null;

  const value = useMemo<AchievementsValue>(() => {
    const xp = totalXp(earned);
    return {
      badges: current?.badges ?? EMPTY_BADGES,
      rank: rankFor(xp),
      xp,
      stats: current?.stats ?? EMPTY_STATS,
      earnedCount: Object.keys(earned).length,
      loading: uid !== null && current === null && message === null,
      error: current === null ? message : null,
      warning: current !== null && message !== null ? PARTIAL : null,
      refresh,
    };
  }, [current, earned, message, uid, refresh]);

  return <AchievementsContext.Provider value={value}>{children}</AchievementsContext.Provider>;
}

export function useAchievements(): AchievementsValue {
  const context = useContext(AchievementsContext);

  if (!context) {
    throw new Error("useAchievements must be used inside AchievementsProvider.");
  }

  return context;
}
