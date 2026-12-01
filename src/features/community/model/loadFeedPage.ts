import { listPosts } from "./FirestoreCommunityRepository";
import type { CommunityPost, FeedScope } from "./communityTypes";
import { FEED_PAGE_SIZE } from "./feedPaging";
import { matchesFeedScope, mergeFeedPosts } from "./feedPolicy";
import { neighbourCells } from "./geoCells";

// Nearby posts are filtered after the query, so a page can come back short.
const MAX_NEARBY_REQUESTS = 5;

type FeedQuery = {
  uid: string;
  cursor: string | null;
  followingIds: string[];
  location: { latitude: number; longitude: number } | null;
};

export async function loadFeedPage(
  scope: FeedScope,
  { uid, cursor, followingIds, location }: FeedQuery,
): Promise<{ posts: CommunityPost[]; cursor: string | null }> {
  const cells = location
    ? neighbourCells(location.latitude, location.longitude)
    : [];
  let posts: CommunityPost[] = [];
  let next = cursor;
  for (let request = 0; request < MAX_NEARBY_REQUESTS; request++) {
    const page = await listPosts(scope, {
      uid,
      cursor: next,
      followingUids: followingIds,
      cells,
    });
    posts = mergeFeedPosts(
      posts,
      page.posts.filter((post) =>
        matchesFeedScope(post, scope, location, followingIds),
      ),
    );
    next = page.cursor;
    if (scope !== "nearby" || posts.length >= FEED_PAGE_SIZE || next === null)
      break;
  }
  return { posts, cursor: next };
}
