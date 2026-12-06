import { useCallback, useMemo, useState } from "react";

import type { SavedLocation } from "@/features/profile/model/Profile";
import type { CommunityPost, FeedScope } from "../model/communityTypes";
import {
  feedEmptyMessage,
  matchesFeedScope,
  mergeFeedPosts,
} from "../model/feedPolicy";
import type { NotificationActor } from "../model/notificationTypes";
import { useFeedActions } from "./useFeedActions";
import { useFeedPages } from "./useFeedPages";

type Following = {
  ids: string[];
  ready: boolean;
  error: string | null;
  /** Set only when the list itself could not be loaded. */
  loadError: string | null;
  toggle: (uid: string) => void;
};

export function useFeed(
  uid: string | null,
  location: SavedLocation | null,
  following: Following,
  actor: NotificationActor | null,
) {
  const [scope, setScope] = useState<FeedScope>("global");
  const followingIds = following.ids;
  const latitude = scope === "nearby" ? location?.latitude : undefined;
  const longitude = scope === "nearby" ? location?.longitude : undefined;
  const blocked = scope === "following" ? following.loadError : null;
  const { state, setPosts, editPosts, staleOtherTabs, setError, refresh, loadMore } =
    useFeedPages({
      uid,
      scope,
      latitude,
      longitude,
      followingIds,
      ready: scope !== "following" || following.ready,
      followingError: blocked,
    });
  const matches = useCallback(
    (post: CommunityPost) =>
      matchesFeedScope(
        post,
        scope,
        latitude !== undefined && longitude !== undefined
          ? { latitude, longitude }
          : null,
        followingIds,
      ),
    [scope, latitude, longitude, followingIds],
  );
  const posts = useMemo(
    () => state.posts.filter(matches),
    [state.posts, matches],
  );
  const prepend = useCallback(
    (post: CommunityPost) => {
      if (matches(post)) setPosts((current) => mergeFeedPosts([post], current));
      staleOtherTabs();
    },
    [matches, setPosts, staleOtherTabs],
  );
  const changeCommentCount = useCallback(
    (id: string, delta: number) => {
      editPosts((current) =>
        current.map((post) =>
          post.id === id
            ? { ...post, commentCount: Math.max(0, post.commentCount + delta) }
            : post,
        ),
      );
    },
    [editPosts],
  );
  const actions = useFeedActions(uid, state.posts, editPosts, setError, actor);

  return {
    ...state,
    ...actions,
    posts,
    scope,
    setScope,
    followAuthor: following.toggle,
    // When the list failed to load, the feed status already says so.
    followingError: blocked ? null : following.error,
    emptyMessage: feedEmptyMessage(
      uid,
      scope,
      location !== null,
      followingIds.length,
    ),
    hasMore: state.cursor !== null,
    refresh,
    loadMore,
    prepend,
    changeCommentCount,
  };
}
