import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";

import { useAuthSession } from "@/features/auth/viewmodels/AuthProvider";
import {
  EMPTY_ACCOUNT_PROFILE,
  type AccountProfile,
  type AccountSettings,
  type NotificationSettings,
  type SavedLocation,
} from "../model/Profile";
import { readProfile, writeProfile, type LoadedProfile } from "../model/ProfileRepository";
import { ensureOneDefault } from "../model/savedLocations";

const SAVE_FAILED = "Your changes could not be saved. Please try again.";
const LOAD_FAILED =
  "Your saved settings could not be loaded, so changes are paused. Check your connection and reopen the app.";

type AccountState = LoadedProfile & {
  uid: string;
  // A real failure (load or save); shown as an error.
  error: string | null;
};

// Notification switches can change one at a time; the rest keep their value.
type SettingsPatch = Partial<Omit<AccountSettings, "notifications">> & {
  notifications?: Partial<NotificationSettings>;
};

type AccountProfileValue = {
  profile: AccountProfile | null;
  loading: boolean;
  error: string | null;
  notice: string | null;
  defaultLocation: SavedLocation | null;
  updateSettings: (patch: SettingsPatch) => void;
  setLocations: (next: SavedLocation[]) => Promise<boolean>;
  setPhotoUri: (uri: string | null) => Promise<boolean>;
};

const ProfileContext = createContext<AccountProfileValue | null>(null);

export function ProfileProvider({ children }: { children: ReactNode }) {
  const uid = useAuthSession().user?.uid ?? null;
  const [account, setAccount] = useState<AccountState | null>(null);
  const [seenUid, setSeenUid] = useState(uid);
  // Saves can start from a stale render (an upload finishing later), so they
  // always build on the newest state.
  const latest = useRef<AccountState | null>(null);

  // A new sign-in (even as the same account) starts without a profile, so
  // nothing stale is shown while the real one loads.
  if (seenUid !== uid) {
    setSeenUid(uid);
    setAccount(null);
  }

  useEffect(() => {
    latest.current = null;
    if (uid === null) return;
    let cancelled = false;

    const show = (next: AccountState) => {
      if (cancelled) return;
      latest.current = next;
      setAccount(next);
    };

    readProfile(uid)
      .then((loaded) =>
        show({ ...loaded, uid, error: loaded.initialized ? null : LOAD_FAILED }),
      )
      .catch(() =>
        show({ profile: EMPTY_ACCOUNT_PROFILE, initialized: false, notice: null, uid, error: LOAD_FAILED }),
      );

    return () => {
      cancelled = true;
    };
  }, [uid]);

  function show(next: AccountState) {
    latest.current = next;
    setAccount(next);
  }

  async function saveProfile(change: (profile: AccountProfile) => AccountProfile) {
    const current = latest.current;
    if (!current || !current.initialized) return false;

    const next = { ...current, profile: change(current.profile), error: null };
    show(next);

    try {
      const notice = await writeProfile(next.uid, next.profile);
      if (latest.current?.uid === next.uid) show({ ...latest.current, notice });
      return true;
    } catch {
      if (latest.current?.uid === next.uid) show({ ...latest.current, error: SAVE_FAILED });
      return false;
    }
  }

  function updateSettings(patch: SettingsPatch) {
    void saveProfile((profile) => ({
      ...profile,
      settings: {
        ...profile.settings,
        ...patch,
        notifications: { ...profile.settings.notifications, ...patch.notifications },
      },
    }));
  }

  const setLocations = (next: SavedLocation[]) =>
    saveProfile((profile) => ({ ...profile, locations: ensureOneDefault(next) }));

  const setPhotoUri = (photoUri: string | null) =>
    saveProfile((profile) => ({ ...profile, photoUri }));

  const current = account?.uid === uid ? account : null;
  const profile = current?.profile ?? null;

  const value: AccountProfileValue = {
    profile,
    loading: uid !== null && profile === null,
    error: current?.error ?? null,
    notice: current?.notice ?? null,
    defaultLocation: profile?.locations.find((place) => place.isDefault) ?? null,
    updateSettings,
    setLocations,
    setPhotoUri,
  };

  return <ProfileContext.Provider value={value}>{children}</ProfileContext.Provider>;
}

export function useAccountProfile(): AccountProfileValue {
  const context = useContext(ProfileContext);

  if (!context) {
    throw new Error("useAccountProfile must be used inside ProfileProvider.");
  }

  return context;
}
