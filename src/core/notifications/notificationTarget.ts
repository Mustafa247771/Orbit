export type NotificationTarget =
  | "/apod"
  | "/launches"
  | "/achievements"
  | "/community"
  | `/passes/${number}`;

const ALLOWED: readonly NotificationTarget[] = ["/apod", "/launches", "/achievements", "/community"];

/** Maps notification payload data to an allow-listed route, or null. */
export function notificationTarget(data: unknown): NotificationTarget | null {
  if (typeof data !== "object" || data === null) return null;
  const href = (data as { href?: unknown }).href;
  if (typeof href === "string" && /^\/passes\/[1-9]\d*$/.test(href)) {
    const id = Number(href.slice("/passes/".length));
    if (Number.isSafeInteger(id)) return `/passes/${id}`;
  }
  return ALLOWED.find((allowed) => allowed === href) ?? null;
}
