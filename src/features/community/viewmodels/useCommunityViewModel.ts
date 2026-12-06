import { router } from "expo-router";
import { useCallback, useMemo } from "react";

import { useAchievements } from "@/features/achievements/viewmodels/AchievementsProvider";
import { useAuthSession } from "@/features/auth/viewmodels/AuthProvider";
import { initialsOf, nameOf } from "@/features/profile/model/profileNames";
import { useAccountProfile } from "@/features/profile/viewmodels/ProfileProvider";
import { COMMENT_MAX } from "../model/commentValidation";
import { communityName } from "../model/communityName";
import type { AuthorSnapshot, CommunityPost } from "../model/communityTypes";
import type { NotificationActor } from "../model/notificationTypes";
import {
  commentView,
  constellationView,
  counterView,
  feedStatusView,
  ONLINE_WINDOW_MS,
  postView,
  SCOPES,
  threadPostView,
  type ObserverView,
} from "./communityViews";
import { useAutoPublish } from "./useAutoPublish";
import { useComments } from "./useComments";
import { useCommunityAlertPermission } from "./useCommunityAlertPermission";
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
  const name = user ? communityName(nameOf(user)) : "Observer";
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
  useCommunityAlertPermission(uid !== null);

  const observerView = (
    observer: (typeof presence.observers)[number],
  ): ObserverView => ({
    ...observer,
    online: now - observer.lastActiveAt < ONLINE_WINDOW_MS,
    own: observer.uid === uid,
    following: following.ids.includes(observer.uid),
  });
  const viewPost = (post: CommunityPost) =>
    postView(post, { uid, now, following: following.ids.includes(post.author.uid) });
  const postOwnerUid = comments.post?.author.uid ?? null;
  const logSighting = useCallback(() => router.push("/sightings/new"), []);
  const refresh = () => {
    feed.refresh();
    void following.reload();
  };
  // Closing the inbox marks it read, as closing it by hand does.
  const openAlert = (postId: string) => {
    if (comments.busy) return;
    notifications.close();
    comments.open(postId);
  };

  return {
    identity: { initials: author?.initials ?? "?", signedIn: uid !== null },
    feed: {
      ...feed,
      scopes: SCOPES,
      status: feedStatusView({
        loading: feed.loading,
        empty: !feed.posts.length,
        offline: feed.offline,
        error: feed.error,
        emptyMessage: feed.emptyMessage,
      }),
      viewPost,
      refresh,
    },
    presence: {
      subtitle: presence.subtitle,
      error: presence.error,
      constellation: constellationView(
        presence.observers.map(observerView),
        presence.moreObservers,
      ),
    },
    compose,
    autoPublish,
    comments: {
      ...comments,
      post: threadPostView(comments.post),
      counter: counterView(comments.text, COMMENT_MAX),
      items: comments.items.map((comment) =>
        commentView(comment, { uid, now, postOwnerUid }),
      ),
    },
    report,
    notifications: { ...notifications, openPost: openAlert },
    search: {
      ...search,
      results: search.results.map(observerView),
    },
    navigation: { logSighting },
  };
}
