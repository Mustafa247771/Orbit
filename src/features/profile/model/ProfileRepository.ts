import { readAccountDoc, writeAccountDoc } from "@/core/storage/cloudDoc";
import type { AccountProfile } from "./Profile";
import { parseAccountProfile } from "./profileValidation";

const PROFILE_DOC = "profile";

const SYNC_LATER =
  "Saved on this phone — will sync to your account when you're online.";
const SHOWING_PHONE_COPY =
  "Showing the copy saved on this phone — it will sync to your account when you're online.";

export type LoadedProfile = {
  profile: AccountProfile;
  /** False when neither the account nor the phone could be read: saving would risk overwriting real data. */
  initialized: boolean;
  /** A friendly line (not a failure): the data is safe on the phone but not yet on the account. */
  notice: string | null;
};

export async function readProfile(uid: string): Promise<LoadedProfile> {
  const result = await readAccountDoc(uid, PROFILE_DOC, parseAccountProfile);

  return {
    profile: result.value,
    initialized: result.initialized,
    notice: result.source === "cache" || result.error ? SHOWING_PHONE_COPY : null,
  };
}

/** Resolves a notice when the account copy is behind; throws when the change is saved nowhere. */
export async function writeProfile(uid: string, profile: AccountProfile): Promise<string | null> {
  const result = await writeAccountDoc(uid, PROFILE_DOC, profile);

  return result.synced ? null : SYNC_LATER;
}
