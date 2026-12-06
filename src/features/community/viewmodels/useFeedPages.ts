import { useFocusEffect } from "expo-router";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";

import { communityErrorMessage } from "../model/communityErrors";
import type { CommunityPost, FeedScope } from "../model/communityTypes";
import { readFeedCache, writeFeedCache } from "../model/feedCache";
import { isFeedOfflineError, mergeFeedPosts } from "../model/feedPolicy";
import { loadFeedPage } from "../model/loadFeedPage";

type Busy = "load" | "refresh" | "more" | null;
// `queryKey` names the scope inputs (location, followed observers) the state was loaded for.
type FeedState = {
  queryKey: string;
  posts: CommunityPost[];
  cursor: string | null;
  busy: Busy;
  offline: boolean;
  error: string | null;
  updatedAt: number;
  cacheReady: boolean;
};
const initial: FeedState = {
  queryKey: "",
  posts: [],
  cursor: null,
  busy: "load",
  offline: false,
  error: null,
  updatedAt: 0,
  cacheReady: false,
};
const STALE_MS = 60_000;

type FeedQuery = {
  uid: string | null;
  scope: FeedScope;
  latitude?: number;
  longitude?: number;
  followingIds: string[];
  ready: boolean;
  followingError: string | null;
};

export function useFeedPages({
  uid,
  scope,
  latitude,
  longitude,
  followingIds,
  ready,
  followingError,
}: FeedQuery) {
  const key =
    scope === "nearby"
      ? `nearby:${latitude}:${longitude}`
      : scope === "following"
        ? `following:${[...followingIds].sort().join(",")}`
        : "global";
  const [states, setStates] = useState<Partial<Record<FeedScope, FeedState>>>(
    {},
  );
  const stored = states[scope];
  const state = stored?.queryKey === key ? stored : initial;

  // `settling` updates only apply while the scope still shows the query they were made for.
  const update = useCallback(
    (
      change: (state: FeedState) => Partial<FeedState>,
      settling = false,
    ) => {
      setStates((current) => {
        const before = current[scope];
        if (settling && before?.queryKey !== key) return current;
        const base = before?.queryKey === key ? before : initial;
        return {
          ...current,
          [scope]: { ...base, queryKey: key, ...change(base) },
        };
      });
    },
    [scope, key],
  );

  const run = useCallback(
    async (mode: Exclude<Busy, null>) => {
      if (!ready || followingError || (state.queryKey === key && state.busy && mode !== "load"))
        return;
      const requested = state.posts;
      update(() => ({ busy: mode, error: null }));
      const location =
        latitude !== undefined && longitude !== undefined
          ? { latitude, longitude }
          : null;
      if (
        !uid ||
        (scope === "nearby" && !location) ||
        (scope === "following" && !followingIds.length)
      ) {
        update(() => ({ posts: [], cursor: null, busy: null, updatedAt: Date.now() }), true);
        return;
      }
      try {
        const page = await loadFeedPage(scope, {
          uid,
          cursor: mode === "more" ? state.cursor : null,
          followingIds,
          location,
        });
        update(
          (current) => ({
            // Keep edits made while the page was loading; replace what it already covers.
            posts: mergeFeedPosts(
              mode === "more"
                ? current.posts
                : current.posts.filter((post) => !requested.includes(post)),
              page.posts,
            ),
            cursor: page.cursor,
            busy: null,
            offline: false,
            updatedAt: Date.now(),
            cacheReady: true,
          }),
          true,
        );
      } catch (failure) {
        const error = communityErrorMessage(failure);
        const offline = mode !== "more" && isFeedOfflineError(failure);
        // A failed read of the saved copy only means there is nothing to show.
        const saved = offline ? await readFeedCache(uid, scope).catch(() => []) : [];
        update(
          (current) => ({
            posts: offline && !current.posts.length ? saved : current.posts,
            busy: null,
            offline,
            error,
            updatedAt: Date.now(),
            cacheReady: current.cacheReady || offline,
          }),
          true,
        );
      }
    },
    [
      ready,
      followingError,
      state,
      key,
      update,
      uid,
      scope,
      latitude,
      longitude,
      followingIds,
    ],
  );

  const setPosts = useCallback(
    (change: (posts: CommunityPost[]) => CommunityPost[]) =>
      update((current) => ({ posts: change(current.posts), cacheReady: true })),
    [update],
  );
  const setError = useCallback(
    (error: string | null) => update(() => ({ error })),
    [update],
  );

  // A star, a delete or a new comment count belongs to every tab holding the post.
  const editPosts = useCallback(
    (change: (posts: CommunityPost[]) => CommunityPost[]) =>
      setStates((current) =>
        Object.fromEntries(
          Object.entries(current).map(([name, before]) => [
            name,
            { ...before, posts: change(before.posts) },
          ]),
        ),
      ),
    [],
  );
  // A new post may belong in other tabs too: they load again when next shown.
  const staleOtherTabs = useCallback(
    () =>
      setStates((current) =>
        Object.fromEntries(
          Object.entries(current).map(([name, before]) => [
            name,
            name === scope ? before : { ...before, updatedAt: 0 },
          ]),
        ),
      ),
    [scope],
  );

  // The focus effect reads these through a ref: if it followed `state`, every star or
  // delete older than a minute would reload the feed and drop the later pages.
  const latest = useRef({ state, run });
  useLayoutEffect(() => {
    latest.current = { state, run };
  });

  useFocusEffect(
    useCallback(() => {
      const { state: shown, run: start } = latest.current;
      if (shown.busy && shown.queryKey === key) return;
      if (shown.queryKey !== key || Date.now() - shown.updatedAt >= STALE_MS)
        void start("load");
      // `uid`, `ready` and `followingError` are not read here, but a change in any of them
      // must run the check again.
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [uid, key, ready, followingError]),
  );

  useEffect(() => {
    // A failed save only costs the offline copy.
    if (uid && state.cacheReady)
      void writeFeedCache(uid, scope, state.posts).catch(() => undefined);
  }, [uid, scope, state.posts, state.cacheReady]);

  return {
    queryKey: key,
    state: {
      posts: state.posts,
      cursor: state.cursor,
      loading: state.busy === "load" || !ready,
      refreshing: state.busy === "refresh",
      loadingMore: state.busy === "more",
      offline: state.offline,
      error: followingError ?? state.error,
    },
    setPosts,
    editPosts,
    staleOtherTabs,
    setError,
    refresh: () => void run("refresh"),
    loadMore: () => {
      if (state.cursor && !state.busy) void run("more");
    },
  };
}
