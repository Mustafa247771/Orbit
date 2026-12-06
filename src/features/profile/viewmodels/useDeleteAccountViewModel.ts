import { useRef, useState } from "react";

import { deleteAccountDocs } from "@/core/storage/cloudDoc";
import { authErrorMessage, isWrongPassword } from "@/features/auth/model/authErrors";
import {
  deleteAccount,
  reauthenticateWithGoogle,
  reauthenticateWithPassword,
  signInMethod,
} from "@/features/auth/model/AuthService";
import { useAuthSession } from "@/features/auth/viewmodels/AuthProvider";
import { removeCommunityData } from "@/features/community/model/FirestoreCommunityRepository";
import { deleteAllNotifications } from "@/features/community/model/FirestoreNotificationRepository";
import { clearLedger } from "@/features/community/model/publishLedger";
import { removeSightings } from "@/features/sightings/model/LocalSightingRepository";

const CONFIRM_WORD = "DELETE";
const DOCS_FAILED =
  "We could not remove your saved data, so your account was not deleted. Check your connection and try again.";
const ACCOUNT_FAILED =
  "Your saved data was removed, but the account itself could not be deleted. Check your connection and try again.";

type Method = "password" | "google" | null;
type FieldErrors = { confirmText?: string; password?: string };

function currentMethod(): Method {
  try {
    return signInMethod();
  } catch {
    return null;
  }
}

// The journal lives only on this phone. The account no longer exists by now, so a
// failure here has nothing left to report to.
async function journalCleared(uid: string): Promise<void> {
  await removeSightings(uid).catch(() => undefined);
  await clearLedger(uid).catch(() => undefined);
}

// The community inbox and posts are account data too; a failure keeps the account like any other.
// Posts must go while the observer is signed in, since only their author may remove them.
async function communityCleared(uid: string): Promise<boolean> {
  try {
    await deleteAllNotifications(uid);
    await removeCommunityData(uid);
    return true;
  } catch {
    return false;
  }
}

export function useDeleteAccountViewModel() {
  const { user } = useAuthSession();
  const submitting = useRef(false);
  const [visible, setVisible] = useState(false);
  const [method, setMethod] = useState<Method>(null);
  const [confirmText, setConfirmText] = useState("");
  const [password, setPassword] = useState("");
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function open() {
    setMethod(currentMethod());
    setConfirmText("");
    setPassword("");
    setFieldErrors({});
    setError(null);
    setVisible(true);
  }

  function close() {
    if (busy) return;
    setVisible(false);
  }

  function changeConfirmText(value: string) {
    setConfirmText(value);
    setFieldErrors((current) => ({ ...current, confirmText: undefined }));
    setError(null);
  }

  function changePassword(value: string) {
    setPassword(value);
    setFieldErrors((current) => ({ ...current, password: undefined }));
    setError(null);
  }

  function validate(): FieldErrors {
    const errors: FieldErrors = {};
    if (confirmText.trim() !== CONFIRM_WORD) {
      errors.confirmText = `Type ${CONFIRM_WORD} in capital letters to confirm.`;
    }
    if (method === "password" && password.length === 0) {
      errors.password = "Enter your password to confirm it is you.";
    }

    return errors;
  }

  async function submit() {
    if (submitting.current || !user) return;
    const errors = validate();
    setFieldErrors(errors);
    setError(null);
    if (errors.confirmText || errors.password) return;

    submitting.current = true;
    setBusy(true);
    try {
      if (method === "password") await reauthenticateWithPassword(password);
      if (method === "google" && !(await reauthenticateWithGoogle())) return;

      // Firestore rules need the user signed in, so the data goes first. If it
      // cannot be removed, stop and keep the account so nothing is orphaned.
      // Submitting again carries on with what is left.
      if (
        !(await communityCleared(user.uid)) ||
        (await deleteAccountDocs(user.uid)).error
      ) {
        setError(DOCS_FAILED);
        return;
      }
      try {
        await deleteAccount();
        // Only once the account is gone: a failed delete must not cost the journal.
        await journalCleared(user.uid);
      } catch {
        // Submitting again reauthenticates, finds no documents and retries the delete.
        setError(ACCOUNT_FAILED);
      }
      // The root route guard leaves the profile screen once auth state is null.
    } catch (failure) {
      if (isWrongPassword(failure)) {
        setFieldErrors({ password: "That password is not correct." });
      } else {
        setError(authErrorMessage(failure));
      }
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }

  return {
    visible,
    method,
    confirmText,
    password,
    fieldErrors,
    busy,
    error,
    open,
    close,
    changeConfirmText,
    changePassword,
    submit,
    confirmWord: CONFIRM_WORD,
  };
}
