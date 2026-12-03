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
  const { state, setPosts, setError, refresh, loadMore } =
    useFeedPages({
      uid,
      scope,
      latitude,
      longitude,
      followingIds,
      ready: scope !== "following" || following.ready,
      followingError: scope === "following" ? following.error : null,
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
    },
    [matches, setPosts],
  );
  const changeCommentCount = useCallback(
    (id: string, delta: number) => {
      setPosts((current) =>
        current.map((post) =>
          post.id === id
            ? { ...post, commentCount: Math.max(0, post.commentCount + delta) }
            : post,
        ),
      );
    },
    [setPosts],
  );
  const actions = useFeedActions(uid, state.posts, setPosts, setError, actor);

  return {
    ...state,
    ...actions,
    posts,
    scope,
    setScope,
    followAuthor: following.toggle,
    followingError: following.error,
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
