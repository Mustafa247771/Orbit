import { useFocusEffect } from "expo-router";
import { useCallback, useLayoutEffect, useRef, useState } from "react";

import { communityErrorMessage } from "../model/communityErrors";
import type { AuthorSnapshot, CommunityPost } from "../model/communityTypes";
import { publishNotice, publishSightings } from "../model/publishSightings";

type Published = { posts: CommunityPost[]; notice: string | null };
// Reuse the job if a focus effect replays or the user returns during an upload.
const publishing = new Map<string, Promise<Published>>();

async function runPublish(author: AuthorSnapshot): Promise<Published> {
  try {
    const results = await publishSightings(author);
    return {
      posts: results.flatMap((r) => (r.status === "published" ? [r.post] : [])),
      notice: publishNotice(results),
    };
  } catch (failure) {
    return { posts: [], notice: communityErrorMessage(failure) };
  }
}

export function useAutoPublish(
  author: AuthorSnapshot | null,
  onPublished: (post: CommunityPost) => void,
) {
  const [notice, setNotice] = useState<string | null>(null);
  const latest = useRef(onPublished);
  useLayoutEffect(() => {
    latest.current = onPublished;
  }, [onPublished]);
  useFocusEffect(
    useCallback(() => {
      if (!author) return;
      let cancelled = false;
      let job = publishing.get(author.uid);
      if (!job) {
        job = runPublish(author).finally(() =>
          publishing.delete(author.uid),
        );
        publishing.set(author.uid, job);
      }
      void job.then((result) => {
        if (cancelled) return;
        setNotice(result.notice);
        for (const post of result.posts) latest.current(post);
      });
      return () => {
        cancelled = true;
      };
    }, [author]),
  );
  return { notice };
}
