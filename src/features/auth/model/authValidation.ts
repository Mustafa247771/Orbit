import { validateDisplayName } from "../../profile/model/profileValidation.ts";

export type AuthMode = "login" | "signup" | "reset";
export type AuthFields = {
  /** Asked at sign-up only; shown to other people in Community. */
  name: string;
  email: string;
  password: string;
  confirmPassword: string;
};
export type AuthFieldErrors = Partial<Record<keyof AuthFields, string>>;

export function validateAuthForm(
  mode: AuthMode,
  fields: AuthFields,
): AuthFieldErrors {
  const errors: AuthFieldErrors = {};
  const email = fields.email.trim();

  if (!email) errors.email = "Enter your email address.";
  else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    errors.email = "Enter a valid email address.";
  }

  if (mode !== "reset" && !fields.password) {
    errors.password = "Enter your password.";
  }

  if (mode === "signup") {
    const nameProblem = validateDisplayName(fields.name);
    if (nameProblem) errors.name = nameProblem;

    // Length and strength come from the account's password policy (newPasswordError).
    if (!fields.confirmPassword) {
      errors.confirmPassword = "Confirm your password.";
    } else if (fields.confirmPassword !== fields.password) {
      errors.confirmPassword = "Your passwords do not match.";
    }
  }

  return errors;
}
