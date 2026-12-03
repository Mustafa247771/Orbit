import { useRef } from "react";
import { Share } from "react-native";

import { communityErrorMessage } from "../model/communityErrors";
import type { CommunityPost } from "../model/communityTypes";
import { deletePost, setEngagement } from "../model/FirestoreCommunityRepository";
import type { NotificationActor } from "../model/notificationTypes";
import { notifyQuietly } from "../model/notifyQuietly";

export function useFeedActions(
  uid: string | null,
  posts: CommunityPost[],
  setPosts: (change: (posts: CommunityPost[]) => CommunityPost[]) => void,
  setError: (error: string | null) => void,
  actor: NotificationActor | null,
) {
  const pending = useRef(new Set<string>());

  const toggle = async (id: string, field: "starredBy" | "seenBy") => {
    const post = posts.find((item) => item.id === id);
    const mutation = `${id}:${field}`;
    if (!uid || !post || pending.current.has(mutation)) return;
    pending.current.add(mutation);
    const before = post[field];
    const on = !before.includes(uid);
    const set = (value: string[]) =>
      setPosts((current) =>
        current.map((item) => (item.id === id ? { ...item, [field]: value } : item)),
      );
    setError(null);
    set(on ? [...before, uid] : before.filter((value) => value !== uid));
    try {
      await setEngagement(id, field, uid, on);
      if (field === "starredBy" && on && actor && post.author.uid !== uid) {
        notifyQuietly(post.author.uid, {
          type: "star",
          actor,
          postId: post.id,
          objectName: post.objectName,
        });
      }
    } catch (failure) {
      set(before);
      setError(communityErrorMessage(failure));
    } finally {
      pending.current.delete(mutation);
    }
  };

  const remove = async (id: string) => {
    if (!uid || posts.find((post) => post.id === id)?.author.uid !== uid || pending.current.has(id))
      return;
    pending.current.add(id);
    setError(null);
    try {
      await deletePost(id);
      setPosts((current) => current.filter((post) => post.id !== id));
    } catch (failure) {
      setError(communityErrorMessage(failure));
    } finally {
      pending.current.delete(id);
    }
  };

  const share = async (post: CommunityPost) => {
    try {
      await Share.share({
        message: `${post.author.name} spotted ${post.objectName}${post.city ? ` from ${post.city}` : ""} on Orbit.\n${post.caption}${post.photoUrl ? `\n${post.photoUrl}` : ""}`,
      });
    } catch {
      setError("Could not open the share sheet. Try again.");
    }
  };

  return {
    deletePost: (id: string) => void remove(id),
    share,
    toggleStar: (id: string) => void toggle(id, "starredBy"),
    toggleSeen: (id: string) => void toggle(id, "seenBy"),
  };
}
