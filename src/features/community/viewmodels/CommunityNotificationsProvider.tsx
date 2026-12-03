import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { AppState } from "react-native";

import {
  enqueueNotificationUpdate,
  notificationsAllowed,
  presentNotification,
} from "@/core/notifications/NotificationService";
import { useAuthSession } from "@/features/auth/viewmodels/AuthProvider";
import { DEFAULT_ACCOUNT_SETTINGS } from "@/features/profile/model/Profile";
import { useAccountProfile } from "@/features/profile/viewmodels/ProfileProvider";
import {
  clearNotifications,
  listenNotifications,
  markNotificationsRead,
} from "../model/FirestoreNotificationRepository";
import {
  collectArrivals,
  communityAlert,
  notificationsErrorMessage,
  unreadIds,
  visibleNotifications,
  type ArrivalState,
} from "../model/notificationFeed";
import type { CommunityNotification } from "../model/notificationTypes";

type Problem = { uid: string; message: string };

type CommunityNotificationsValue = {
  /** Newest first, only the kinds the user left switched on. */
  items: CommunityNotification[];
  unreadCount: number;
  loading: boolean;
  error: string | null;
  markAllRead: () => void;
  markRead: (ids: string[]) => void;
  clear: (ids: string[]) => void;
  clearAll: () => void;
};

const NONE: CommunityNotification[] = [];

const CommunityNotificationsContext = createContext<CommunityNotificationsValue | null>(null);

// A missed alert is dropped: the inbox still lists it.
function announce(item: CommunityNotification) {
  void enqueueNotificationUpdate(async () => {
    if (await notificationsAllowed()) await presentNotification(communityAlert(item));
  }).catch(() => undefined);
}

export function CommunityNotificationsProvider({ children }: { children: ReactNode }) {
  const uid = useAuthSession().user?.uid ?? null;
  const { profile } = useAccountProfile();
  const settingsReady = profile !== null;
  const settings = profile?.settings.notifications ?? DEFAULT_ACCOUNT_SETTINGS.notifications;
  const { communityLikes, communityComments, communityFollows } = settings;
  const kinds = useMemo(
    () => ({ communityLikes, communityComments, communityFollows }),
    [communityLikes, communityComments, communityFollows],
  );
  const [inbox, setInbox] = useState<{ uid: string; items: CommunityNotification[] } | null>(null);
  const [listenProblem, setListenProblem] = useState<Problem | null>(null);
  const [writeProblem, setWriteProblem] = useState<Problem | null>(null);
  const [attempt, setAttempt] = useState(0);
  // Read by the live listener, which must keep running when a switch changes.
  const kindsNow = useRef(kinds);

  useEffect(() => {
    kindsNow.current = kinds;
  }, [kinds]);

  // Listening starts once the switches are known, so an alert is never judged by defaults.
  useEffect(() => {
    if (!uid || !settingsReady) return;
    let arrivals: ArrivalState | null = null;
    return listenNotifications(
      uid,
      (items) => {
        const next = collectArrivals(arrivals, items);
        arrivals = next.state;
        setInbox({ uid, items });
        setListenProblem(null);
        for (const item of visibleNotifications(next.arrivals, kindsNow.current)) announce(item);
      },
      (error) => setListenProblem({ uid, message: notificationsErrorMessage(error) }),
    );
  }, [uid, settingsReady, attempt]);

  const listened = inbox?.uid === uid ? inbox.items : NONE;
  const items = useMemo(() => visibleNotifications(listened, kinds), [listened, kinds]);
  const unread = useMemo(() => unreadIds(items), [items]);
  const listenError = listenProblem?.uid === uid ? listenProblem.message : null;
  const writeError = writeProblem?.uid === uid ? writeProblem.message : null;
  const listenFailed = listenError !== null;

  // A failed listener never recovers by itself (for example before the inbox rules are
  // published), so coming back to the app listens again.
  useEffect(() => {
    if (!listenFailed) return;
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") setAttempt((count) => count + 1);
    });
    return () => subscription.remove();
  }, [listenFailed]);

  // The live snapshot already shows a write at once, so nothing is patched here.
  function write(job: (owner: string) => Promise<void>) {
    if (!uid) return;
    setWriteProblem(null);
    job(uid).catch((error: unknown) =>
      setWriteProblem({ uid, message: notificationsErrorMessage(error) }),
    );
  }

  const markRead = (ids: string[]) => {
    if (ids.length) write((owner) => markNotificationsRead(owner, ids));
  };
  const clear = (ids: string[]) => {
    if (ids.length) write((owner) => clearNotifications(owner, ids));
  };

  const value: CommunityNotificationsValue = {
    items,
    unreadCount: unread.length,
    loading: uid !== null && inbox?.uid !== uid && listenError === null,
    error: writeError ?? listenError,
    markAllRead: () => markRead(unread),
    markRead,
    clear,
    clearAll: () => clear(items.map((item) => item.id)),
  };

  return (
    <CommunityNotificationsContext.Provider value={value}>
      {children}
    </CommunityNotificationsContext.Provider>
  );
}

export function useCommunityNotifications(): CommunityNotificationsValue {
  const context = useContext(CommunityNotificationsContext);

  if (!context) {
    throw new Error("useCommunityNotifications must be used inside CommunityNotificationsProvider.");
  }

  return context;
}
