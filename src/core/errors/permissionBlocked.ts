/** True when a permission error says the system will no longer ask, so only Settings can fix it. */
export function isPermissionBlocked(failure: unknown): boolean {
  return (
    typeof failure === "object" &&
    failure !== null &&
    "blocked" in failure &&
    failure.blocked === true
  );
}
