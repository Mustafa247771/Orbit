// Pure notification helpers. Keep this file free of Firebase imports so Node tests can load it.
import { isRecord } from "@/core/validation/guards";

export type CommunityNotificationType = "star" | "comment" | "follow";

export type NotificationActor = { uid: string; name: string; initials: string };

export type CommunityNotification = {
  id: string;
  type: CommunityNotificationType;
  actor: NotificationActor;
  postId: string | null;
  objectName: string | null;
  /** Milliseconds since the epoch. */
  createdAt: number;
  read: boolean;
};

type NotificationIdInput =
  | { type: "star"; postId: string; actorUid: string }
  | { type: "comment"; commentId: string }
  | { type: "follow"; actorUid: string };

/**
 * The id says who did what to what, so one observer cannot leave a second alert
 * for the same post, comment or follow: the rules only allow creating it.
 */
export function notificationId(input: NotificationIdInput): string {
  switch (input.type) {
    case "star":
      return `star_${input.postId}_${input.actorUid}`;
    case "comment":
      return `comment_${input.commentId}`;
    case "follow":
      return `follow_${input.actorUid}`;
  }
}

// Firestore Timestamp objects are read by shape so this file needs no Firebase import.
function milliseconds(value: unknown): number | null {
  const ms =
    isRecord(value) && typeof value.toMillis === "function"
      ? value.toMillis()
      : value;
  return typeof ms === "number" && Number.isFinite(ms) ? ms : null;
}

function isOptionalText(value: unknown): value is string | null | undefined {
  return value === undefined || value === null || typeof value === "string";
}

/** An inbox document, or null when it is not a well-formed alert. */
export function parseNotification(
  id: string,
  data: unknown,
): CommunityNotification | null {
  if (!id || !isRecord(data)) return null;
  const { type, actor, postId, objectName, createdAt, read } = data;
  const when = milliseconds(createdAt);
  if (
    (type !== "star" && type !== "comment" && type !== "follow") ||
    !isRecord(actor) ||
    typeof actor.uid !== "string" ||
    !actor.uid ||
    typeof actor.name !== "string" ||
    !actor.name.trim() ||
    typeof actor.initials !== "string" ||
    !isOptionalText(postId) ||
    !isOptionalText(objectName) ||
    when === null ||
    typeof read !== "boolean"
  )
    return null;
  // Star and comment alerts open the post, so they cannot do without it.
  if (type !== "follow" && !postId) return null;

  return {
    id,
    type,
    actor: { uid: actor.uid, name: actor.name, initials: actor.initials },
    postId: postId || null,
    objectName: objectName || null,
    createdAt: when,
    read,
  };
}

export function notificationText({
  type,
  actor,
  objectName,
}: CommunityNotification): string {
  if (type === "follow") return `${actor.name} started following you`;
  const verb = type === "star" ? "starred" : "commented on";
  return `${actor.name} ${verb} your ${objectName ? `${objectName} ` : ""}sighting`;
}
