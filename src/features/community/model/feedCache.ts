import { enqueueByKey } from "@/core/async/keyedQueue";
import { readJson, writeJson } from "@/core/storage/jsonCache";
import { FEED_PAGE_SIZE } from "./feedPaging";
import type { CommunityPost, FeedScope } from "./communityTypes";

const fileName = (uid: string, scope: FeedScope) =>
  `community-feed-${uid}-${scope}.json`;

export async function readFeedCache(
  uid: string,
  scope: FeedScope,
): Promise<CommunityPost[]> {
  return enqueueByKey(fileName(uid, scope), async () => {
    const posts = await readJson(fileName(uid, scope));
    return Array.isArray(posts)
      ? (posts as CommunityPost[]).slice(0, FEED_PAGE_SIZE)
      : [];
  });
}

export function writeFeedCache(
  uid: string,
  scope: FeedScope,
  posts: CommunityPost[],
): Promise<void> {
  const page = posts.slice(0, FEED_PAGE_SIZE);
  return enqueueByKey(fileName(uid, scope), () =>
    writeJson(fileName(uid, scope), page),
  );
}
