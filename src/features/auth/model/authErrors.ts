import { errorCode } from "@/core/errors/errorCode";

const MESSAGES: Record<string, string> = {
  "google/configuration-missing":
    "Google sign-in is not configured yet. Please use email sign-in for now.",
  "google/expo-go":
    "Google sign-in does not work in Expo Go. Use email and password here, or run a development build.",
  "google/native-build-required":
    "This build of the app does not include Google sign-in. Use email and password, or install a newer build.",
  "google/no-token": "Google sign-in did not finish. Please try again.",
  PLAY_SERVICES_NOT_AVAILABLE: "Update Google Play services and try again.",
  DEVELOPER_ERROR:
    "Google sign-in is not configured correctly. Please try email sign-in.",
  ONE_TAP_START_FAILED: "Google sign-in could not start. Please try again.",
  IN_PROGRESS: "A sign-in request is already running. Please wait a moment.",
  "auth/account-exists-with-different-credential":
    "This email already uses another sign-in method. Please log in using that method.",
  "app/configuration-missing":
    "Sign-in is not configured yet. Add the Firebase app settings and reload the app.",
  "auth/invalid-api-key":
    "Sign-in is not configured correctly. Check the Firebase app settings.",
  "auth/app-not-authorized":
    "Sign-in is not available for this app yet. Check the Firebase project settings.",
  "auth/operation-not-allowed":
    "Email and password sign-in is not enabled yet. Enable it in Firebase Authentication.",
  "auth/invalid-email": "Enter a valid email address.",
  "auth/missing-password": "Enter your password.",
  "auth/invalid-credential": "The email or password is incorrect.",
  "auth/wrong-password": "The email or password is incorrect.",
  "auth/user-not-found": "The email or password is incorrect.",
  "auth/email-already-in-use":
    "An account already uses this email. Try signing in instead.",
  "auth/weak-password":
    "Choose a password that meets the password requirements.",
  "auth/network-request-failed":
    "We could not connect. Check your internet connection and try again.",
  "auth/too-many-requests":
    "There have been too many attempts. Please wait a little and try again.",
  "auth/user-disabled":
    "This account has been disabled. Please contact support.",
  "auth/requires-recent-login": "Please sign in again to continue.",
  "auth/user-mismatch":
    "That sign-in belongs to a different account. Use the account you are signed in with.",
  "auth/user-token-expired":
    "Your session has expired. Please sign out, log in again and retry.",
  "auth/credential-already-in-use":
    "That sign-in is already linked to another account.",
};

const WRONG_PASSWORD_CODES = ["auth/invalid-credential", "auth/wrong-password"];

/** True when a reauthentication failed because the password was not right. */
export function isWrongPassword(error: unknown): boolean {
  return WRONG_PASSWORD_CODES.includes(errorCode(error));
}

export function authErrorMessage(error: unknown): string {
  return (
    MESSAGES[errorCode(error)] ??
    "We could not complete that request. Please try again."
  );
}
