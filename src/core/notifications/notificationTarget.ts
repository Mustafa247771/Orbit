export type NotificationTarget =
  | "/apod"
  | "/launches"
  | "/achievements"
  | "/community"
  | `/passes/${number}`
  | `/launches?id=${string}`;

const LAUNCH_LINK = /^\/launches\?id=([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i;

const ALLOWED: readonly NotificationTarget[] = ["/apod", "/launches", "/achievements", "/community"];

/** Maps notification payload data to an allow-listed route, or null. */
export function notificationTarget(data: unknown): NotificationTarget | null {
  if (typeof data !== "object" || data === null) return null;
  const href = (data as { href?: unknown }).href;
  if (typeof href === "string" && /^\/passes\/[1-9]\d*$/.test(href)) {
    const id = Number(href.slice("/passes/".length));
    if (Number.isSafeInteger(id)) return `/passes/${id}`;
  }
  const launch = typeof href === "string" ? LAUNCH_LINK.exec(href) : null;
  if (launch) return `/launches?id=${launch[1]}`;
  return ALLOWED.find((allowed) => allowed === href) ?? null;
}
