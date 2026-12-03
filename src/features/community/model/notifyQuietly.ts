import {
  sendNotification,
  type NotificationInput,
} from "./FirestoreNotificationRepository";

/**
 * Sends an alert for an action that already succeeded. It never waits and never
 * throws: a lost or refused alert (a repeat is refused by the rules) must not fail
 * or undo the action.
 */
export function notifyQuietly(recipientUid: string, input: NotificationInput): void {
  void Promise.resolve()
    .then(() => sendNotification(recipientUid, input))
    .catch(() => {});
}
