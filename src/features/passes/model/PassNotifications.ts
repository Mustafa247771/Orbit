import {
  enqueueNotificationUpdate,
  scheduleReminders,
  type Reminder,
} from "@/core/notifications/NotificationService";
import type { PredictedPass } from "./PassPredictionService";

export const PASS_REMINDER_PREFIX = "orbit:pass:";

export const MAX_REMINDERS = 30;
export const REMINDER_HORIZON_MS = 3 * 24 * 3_600_000;
const MIN_NOTICE_MS = 15_000;

export type PassSource = {
  satelliteId: number;
  name: string;
  passes: readonly PredictedPass[];
};

/** Soonest-first reminders `minutes` before each visible pass in the next days, capped in total. */
export function passReminders(
  minutes: number,
  sources: readonly PassSource[],
  now = Date.now(),
): Reminder[] {
  return sources
    .flatMap(({ satelliteId, name, passes }) =>
      passes
        .filter((pass) => pass.opticallyVisible)
        .map((pass) => ({ satelliteId, name, pass, at: pass.startAt - minutes * 60_000 })),
    )
    .filter(({ at }) => at > now + MIN_NOTICE_MS && at < now + REMINDER_HORIZON_MS)
    .sort((a, b) => a.at - b.at)
    .slice(0, MAX_REMINDERS)
    .map(({ satelliteId, name, pass, at }) => ({
      id: pass.id,
      at: new Date(at),
      title: `${name} pass in ${minutes} min`,
      body: `Look ${pass.direction}, maximum elevation ${Math.round(pass.peakElevation)}°.`,
      href: `/passes/${satelliteId}`,
    }));
}

export function syncPassReminders(
  minutes: number,
  sources: PassSource[],
): Promise<void> {
  return enqueueNotificationUpdate(() =>
    scheduleReminders(PASS_REMINDER_PREFIX, passReminders(minutes, sources)),
  );
}
