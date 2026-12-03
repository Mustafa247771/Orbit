import {
  collection,
  doc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  writeBatch,
  type DocumentReference,
  type WriteBatch,
} from "firebase/firestore";

import { withTimeout } from "@/core/async/withTimeout";
import { getDb } from "@/core/firebase/firestore";
import {
  notificationId,
  parseNotification,
  type CommunityNotification,
  type CommunityNotificationType,
  type NotificationActor,
} from "./notificationTypes";

// The inbox shows the newest alerts; one batch never touches more than this.
const INBOX_LIMIT = 50;
const PURGE_BATCH = 400;
const PURGE_TIMEOUT_MS = 8000;

export type NotificationInput = {
  type: CommunityNotificationType;
  actor: NotificationActor;
  postId?: string;
  objectName?: string;
  commentId?: string;
};

function inboxDoc(uid: string, id: string) {
  return doc(getDb(), "users", uid, "notifications", id);
}

function idOf({ type, actor, postId, commentId }: NotificationInput): string {
  if (type === "follow") return notificationId({ type, actorUid: actor.uid });
  if (!postId) throw new Error("A star or comment alert needs its post.");
  if (type === "star") return notificationId({ type, postId, actorUid: actor.uid });
  if (!commentId) throw new Error("A comment alert needs its comment.");
  return notificationId({ type, commentId });
}

/**
 * Leaves an alert in the recipient's inbox; the actor's own client does this because
 * there is no backend. Repeating an action is refused by the rules (only the inbox
 * owner may change an existing alert), so callers ignore a rejection.
 */
export async function sendNotification(
  recipientUid: string,
  input: NotificationInput,
): Promise<void> {
  if (recipientUid === input.actor.uid) return;
  const { uid, name, initials } = input.actor;
  await setDoc(inboxDoc(recipientUid, idOf(input)), {
    type: input.type,
    actor: { uid, name, initials },
    postId: input.type === "follow" ? null : (input.postId ?? null),
    objectName: input.objectName ?? null,
    createdAt: serverTimestamp(),
    read: false,
  });
}

export function listenNotifications(
  uid: string,
  onChange: (items: CommunityNotification[]) => void,
  onError: (error: unknown) => void,
): () => void {
  return onSnapshot(
    query(
      collection(getDb(), "users", uid, "notifications"),
      orderBy("createdAt", "desc"),
      limit(INBOX_LIMIT),
    ),
    (snapshot) => {
      const items: CommunityNotification[] = [];
      for (const entry of snapshot.docs) {
        // An alert whose server time has not arrived yet reads as the local time.
        const item = parseNotification(
          entry.id,
          entry.data({ serverTimestamps: "estimate" }),
        );
        if (item) items.push(item);
      }
      onChange(items);
    },
    onError,
  );
}

async function writeInbox(
  uid: string,
  ids: string[],
  write: (batch: WriteBatch, reference: DocumentReference) => void,
): Promise<void> {
  const unique = [...new Set(ids)].slice(0, INBOX_LIMIT);
  if (!unique.length) return;
  const batch = writeBatch(getDb());
  for (const id of unique) write(batch, inboxDoc(uid, id));
  await batch.commit();
}

export function markNotificationsRead(uid: string, ids: string[]): Promise<void> {
  return writeInbox(uid, ids, (batch, reference) =>
    batch.update(reference, { read: true }),
  );
}

export function clearNotifications(uid: string, ids: string[]): Promise<void> {
  return writeInbox(uid, ids, (batch, reference) => batch.delete(reference));
}

/** Account deletion: removes the whole inbox, not only the newest alerts. */
export async function deleteAllNotifications(uid: string): Promise<void> {
  const db = getDb();
  for (;;) {
    const page = await withTimeout(
      getDocs(
        query(collection(db, "users", uid, "notifications"), limit(PURGE_BATCH)),
      ),
      PURGE_TIMEOUT_MS,
    );
    if (page.empty) return;
    const batch = writeBatch(db);
    for (const entry of page.docs) batch.delete(entry.ref);
    // An offline commit waits for the network, so it is bounded like the other deletes.
    await withTimeout(batch.commit(), PURGE_TIMEOUT_MS);
    if (page.size < PURGE_BATCH) return;
  }
}
