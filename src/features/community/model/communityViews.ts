import type { CommunityPost, Observer, PostComment } from "./communityTypes";
import type { CommunityNotification } from "./notificationTypes";

export const SCOPES = [
  { value: "global", label: "Global" },
  { value: "nearby", label: "Nearby" },
  { value: "following", label: "Following" },
] as const;

export type PostView = CommunityPost & {
  ago: string;
  own: boolean;
  starred: boolean;
  seen: boolean;
  following: boolean;
};

export type CommentView = PostComment & { ago: string; own: boolean };
export type NotificationView = CommunityNotification & { text: string; ago: string };
export type ObserverView = Observer & {
  online: boolean;
  own: boolean;
  following: boolean;
};

// Focus updates are intermittent on mobile; allow 15 minutes before showing offline.
export const ONLINE_WINDOW_MS = 15 * 60_000;
