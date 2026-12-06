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
  getPost,
  listComments,
} from "../model/FirestoreCommunityRepository";
import type { NotificationActor } from "../model/notificationTypes";
import { notifyQuietly } from "../model/notifyQuietly";

type Thread = {
  postId: string;
  items: PostComment[];
  loading: boolean;
  error: string | null;
  // Null while a post opened from outside the feed is still being fetched.
  post: CommunityPost | null;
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

  const load = (postId: string, known: CommunityPost | null) => {
    setThread({ postId, items: [], loading: true, error: null, post: known });
    // An alert can name a post the feed does not hold.
    Promise.all([listComments(postId), known ?? getPost(postId)]).then(
      ([items, post]) => patch(postId, () => ({ items, post, loading: false })),
      (failure: unknown) =>
        patch(postId, () => ({
          loading: false,
          error: communityErrorMessage(failure),
        })),
    );
  };

  const open = (postId: string) => {
    if (busy) return;
    setText("");
    setInputError(null);
    load(postId, posts.find((item) => item.id === postId) ?? null);
  };

  const close = () => {
    if (busy) return;
    setThread(null);
    setText("");
    setInputError(null);
  };

  const add = async () => {
    if (!thread || thread.loading || busy) return;
    const { postId, post } = thread;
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
      if (actor && post && post.author.uid !== actor.uid) {
        notifyQuietly(post.author.uid, {
          type: "comment",
          actor,
          postId,
          objectName: post.objectName,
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
    if (!thread || busy || !author) return;
    const target = thread.items.find((item) => item.id === id);
    // The comment's author or the post's owner may remove it, as the rules allow.
    if (!target || (target.author.uid !== author.uid && thread.post?.author.uid !== author.uid))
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
    post: thread?.post ?? null,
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
    // Reloads the thread and keeps what was typed.
    retry: () => {
      if (thread && !busy) load(thread.postId, thread.post);
    },
    add: () => void add(),
    deleteComment: (id: string) => void remove(id),
  };
}
