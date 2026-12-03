import { router } from "expo-router";
import { useCallback, useMemo } from "react";

import { timeAgo } from "@/core/time/timeAgo";
import { useAchievements } from "@/features/achievements/viewmodels/AchievementsProvider";
import { useAuthSession } from "@/features/auth/viewmodels/AuthProvider";
import { initialsOf, nameOf } from "@/features/profile/model/profileNames";
import { useAccountProfile } from "@/features/profile/viewmodels/ProfileProvider";
import type { AuthorSnapshot, CommunityPost } from "../model/communityTypes";
import {
  ONLINE_WINDOW_MS,
  type CommentView,
  type ObserverView,
  type PostView,
} from "../model/communityViews";
import type { NotificationActor } from "../model/notificationTypes";
import { useAutoPublish } from "./useAutoPublish";
import { useComments } from "./useComments";
import { useCompose } from "./useCompose";
import { useFeed } from "./useFeed";
import { useFollowing } from "./useFollowing";
import { useNotificationsInbox } from "./useNotificationsInbox";
import { useObserverSearch } from "./useObserverSearch";
import { usePresence } from "./usePresence";
import { useReport } from "./useReport";

export function useCommunityViewModel() {
  const { user } = useAuthSession();
  const { defaultLocation } = useAccountProfile();
  const { rank } = useAchievements();
  const uid = user?.uid ?? null;
  const name = user ? nameOf(user) : "Observer";
  const author = useMemo<AuthorSnapshot | null>(
    () =>
      uid
        ? {
            uid,
            name,
            initials: initialsOf(name),
            rank: rank.title,
          }
        : null,
    [uid, name, rank.title],
  );
  // The rules accept exactly these keys in an alert's actor, so no rank.
  const actor = useMemo<NotificationActor | null>(
    () =>
      author && { uid: author.uid, name: author.name, initials: author.initials },
    [author],
  );
  const following = useFollowing(uid, actor);
  const feed = useFeed(uid, defaultLocation, following, actor);
  const presence = usePresence(author);
  const autoPublish = useAutoPublish(author, feed.prepend);
  const compose = useCompose(author, defaultLocation, feed.prepend);
  const comments = useComments(author, feed.changeCommentCount, feed.posts, actor);
  const report = useReport(uid);
  const search = useObserverSearch(uid, following);
  const { now } = presence;
  const notifications = useNotificationsInbox(now);

  const observerView = (
    observer: (typeof presence.observers)[number],
  ): ObserverView => ({
    ...observer,
    online: now - observer.lastActiveAt < ONLINE_WINDOW_MS,
    own: observer.uid === uid,
    following: following.ids.includes(observer.uid),
  });
  const viewPost = (post: CommunityPost): PostView => ({
    ...post,
    ago: timeAgo(post.createdAt, now, "compact"),
    own: post.author.uid === uid,
    starred: uid !== null && post.starredBy.includes(uid),
    seen: uid !== null && post.seenBy.includes(uid),
    following: following.ids.includes(post.author.uid),
  });
  const commentItems: CommentView[] = comments.items.map((comment) => ({
    ...comment,
    ago: timeAgo(comment.createdAt, now, "compact"),
    own: comment.author.uid === uid,
  }));
  const logSighting = useCallback(() => router.push("/sightings/new"), []);
  const refresh = () => {
    feed.refresh();
    void following.reload();
  };

  return {
    identity: { initials: author?.initials ?? "?", signedIn: uid !== null },
    feed: {
      ...feed,
      viewPost,
      refresh,
    },
    presence: { ...presence, observers: presence.observers.map(observerView) },
    compose,
    autoPublish,
    comments: { ...comments, items: commentItems },
    report,
    notifications,
    search: {
      ...search,
      results: search.results.map(observerView),
    },
    navigation: { logSighting },
  };
}
