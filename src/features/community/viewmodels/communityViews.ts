// Display values for the community views: components draw these and decide nothing.
import { timeAgo } from "@/core/time/timeAgo";
import type { CommunityPost, Observer, PostComment } from "../model/communityTypes";
import type { CommunityNotification } from "../model/notificationTypes";

export const SCOPES = [
  { value: "global", label: "Global" },
  { value: "nearby", label: "Nearby" },
  { value: "following", label: "Following" },
] as const;

// Focus updates are intermittent on mobile; allow 15 minutes before showing offline.
export const ONLINE_WINDOW_MS = 15 * 60_000;
// The constellation has four places for observers.
const MAX_STARS = 4;
const STAR_NAME_MAX = 12;

export type PostView = CommunityPost & {
  meta: string;
  own: boolean;
  starred: boolean;
  seen: boolean;
  following: boolean;
  starLabel: string;
  starHint: string;
  commentLabel: string;
  commentHint: string;
  seenLabel: string;
  seenHint: string;
  menuHint: string;
  photoHint: string;
};

export type CommentView = PostComment & { ago: string; canDelete: boolean };
export type NotificationView = CommunityNotification & { text: string; ago: string };
export type ObserverView = Observer & {
  online: boolean;
  own: boolean;
  following: boolean;
};
export type ConstellationView = {
  stars: { uid: string; initials: string; name: string; online: boolean }[];
  summary: string;
  more: string | null;
};
export type CounterView = { text: string; over: boolean };
export type ThreadPostView = { title: string; caption: string };

export function postView(
  post: CommunityPost,
  { uid, now, following }: { uid: string | null; now: number; following: boolean },
): PostView {
  const starred = uid !== null && post.starredBy.includes(uid);
  const seen = uid !== null && post.seenBy.includes(uid);
  const ago = timeAgo(post.createdAt, now, "compact");
  return {
    ...post,
    meta: post.city ? `${post.city} · ${ago}` : ago,
    own: post.author.uid === uid,
    starred,
    seen,
    following,
    starLabel: `${post.starredBy.length}`,
    starHint: `${starred ? "Unstar" : "Star"} post, ${post.starredBy.length} stars`,
    commentLabel: `${post.commentCount}`,
    commentHint: `Open ${post.commentCount} comments`,
    seenLabel: `${seen ? "Seen" : "Seen too"} · ${post.seenBy.length}`,
    seenHint: `${seen ? "Unmark" : "Mark"} seen, ${post.seenBy.length} observers saw this`,
    menuHint: `Options for ${post.author.name}'s post`,
    photoHint: `${post.objectName} photo`,
  };
}

export function commentView(
  comment: PostComment,
  { uid, now, postOwnerUid }: { uid: string | null; now: number; postOwnerUid: string | null },
): CommentView {
  return {
    ...comment,
    ago: timeAgo(comment.createdAt, now, "compact"),
    canDelete: uid !== null && (comment.author.uid === uid || postOwnerUid === uid),
  };
}

export function threadPostView(post: CommunityPost | null): ThreadPostView | null {
  return post && { title: `${post.author.name} · ${post.objectName}`, caption: post.caption };
}

export function constellationView(
  observers: readonly ObserverView[],
  moreObservers: number,
): ConstellationView {
  const shown = observers.slice(0, MAX_STARS);
  const more = moreObservers + Math.max(0, observers.length - MAX_STARS);
  return {
    stars: shown.map(({ uid, initials, name, online }) => ({
      uid,
      initials,
      online,
      name: name.length > STAR_NAME_MAX ? `${name.slice(0, STAR_NAME_MAX - 1)}…` : name,
    })),
    summary: `Community observers: ${shown
      .map((observer) => `${observer.name}${observer.online ? ", online" : ", offline"}`)
      .join(", ")}`,
    more: more > 0 ? `+${more} more` : null,
  };
}

export function feedStatusView({
  loading,
  empty,
  offline,
  error,
  emptyMessage,
}: {
  loading: boolean;
  empty: boolean;
  offline: boolean;
  error: string | null;
  emptyMessage: string;
}) {
  return {
    loading,
    offlineNotice: !offline
      ? null
      : empty
        ? "Offline. Check your connection and try again."
        : "Offline, showing saved posts.",
    error: loading ? null : error,
    emptyMessage: !loading && empty && !error ? emptyMessage : null,
    savedNotice: !loading && empty && offline ? "No saved posts for this feed yet." : null,
  };
}

export function counterView(value: string, max: number): CounterView {
  const length = value.trim().length;
  return { text: `${length}/${max}`, over: length > max };
}
