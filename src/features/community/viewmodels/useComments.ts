import { useState } from "react";

import { validateComment } from "../model/commentValidation";
import { communityErrorMessage } from "../model/communityErrors";
import type {
  AuthorSnapshot,
  CommunityPost,
  PostComment,
} from "../model/communityTypes";
import {
  addComment,
  deleteComment,
  listComments,
} from "../model/FirestoreCommunityRepository";
import type { NotificationActor } from "../model/notificationTypes";
import { notifyQuietly } from "../model/notifyQuietly";

type Thread = {
  postId: string;
  items: PostComment[];
  loading: boolean;
  error: string | null;
  // Whom a new comment alerts; null when the post is not in the feed.
  owner: { uid: string; objectName: string } | null;
};

export function useComments(
  author: AuthorSnapshot | null,
  onCountChange: (id: string, delta: number) => void,
  posts: CommunityPost[],
  actor: NotificationActor | null,
) {
  const [thread, setThread] = useState<Thread | null>(null);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [inputError, setInputError] = useState<string | null>(null);

  // A slow answer for a thread the user already left must not change the one now open.
  const patch = (postId: string, change: (thread: Thread) => Partial<Thread>) =>
    setThread((current) =>
      current?.postId === postId ? { ...current, ...change(current) } : current,
    );

  const open = (postId: string) => {
    if (busy) return;
    const post = posts.find((item) => item.id === postId);
    setThread({
      postId,
      items: [],
      loading: true,
      error: null,
      owner: post ? { uid: post.author.uid, objectName: post.objectName } : null,
    });
    setText("");
    setInputError(null);
    listComments(postId).then(
      (items) => patch(postId, () => ({ items, loading: false })),
      (failure: unknown) =>
        patch(postId, () => ({
          loading: false,
          error: communityErrorMessage(failure),
        })),
    );
  };

  const close = () => {
    if (busy) return;
    setThread(null);
    setText("");
    setInputError(null);
  };

  const add = async () => {
    if (!thread || thread.loading || busy) return;
    const { postId, owner } = thread;
    const problem = validateComment(text);
    setInputError(problem);
    patch(postId, () => ({ error: null }));
    if (problem) return;
    if (!author) {
      patch(postId, () => ({ error: "Sign in to add a comment." }));
      return;
    }
    setBusy(true);
    try {
      const comment = await addComment(postId, author, text);
      patch(postId, (current) => ({ items: [...current.items, comment] }));
      setText("");
      onCountChange(postId, 1);
      if (actor && owner && owner.uid !== actor.uid) {
        notifyQuietly(owner.uid, {
          type: "comment",
          actor,
          postId,
          objectName: owner.objectName,
          commentId: comment.id,
        });
      }
    } catch (failure) {
      patch(postId, () => ({ error: communityErrorMessage(failure) }));
    } finally {
      setBusy(false);
    }
  };

  const remove = async (id: string) => {
    if (
      !thread ||
      busy ||
      thread.items.find((item) => item.id === id)?.author.uid !== author?.uid
    )
      return;
    const { postId } = thread;
    setBusy(true);
    patch(postId, () => ({ error: null }));
    try {
      await deleteComment(postId, id);
      patch(postId, (current) => ({
        items: current.items.filter((item) => item.id !== id),
      }));
      onCountChange(postId, -1);
    } catch (failure) {
      patch(postId, () => ({ error: communityErrorMessage(failure) }));
    } finally {
      setBusy(false);
    }
  };

  return {
    postId: thread?.postId ?? null,
    items: thread?.items ?? [],
    text,
    loading: thread?.loading ?? false,
    busy,
    error: thread?.error ?? null,
    inputError,
    open,
    close,
    setText: (value: string) => {
      setText(value);
      setInputError(null);
    },
    retry: () => {
      if (thread) open(thread.postId);
    },
    add: () => void add(),
    deleteComment: (id: string) => void remove(id),
  };
}
