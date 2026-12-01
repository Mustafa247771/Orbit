import { lengthProblem } from "@/core/validation/length";
import type { PostDraft } from "./communityTypes";

export const CAPTION_MIN = 3;
export const CAPTION_MAX = 500;
export const OBJECT_NAME_MIN = 2;
export const OBJECT_NAME_MAX = 40;
export const POST_COOLDOWN_MS = 10_000;

export type PostErrors = Partial<Record<"caption" | "objectName", string>>;

export function validatePostDraft(draft: PostDraft): PostErrors {
  const errors: PostErrors = {};
  const caption = lengthProblem(draft.caption, {
    min: CAPTION_MIN,
    max: CAPTION_MAX,
    subject: "A caption",
  });
  const objectName = lengthProblem(draft.objectName, {
    min: OBJECT_NAME_MIN,
    max: OBJECT_NAME_MAX,
    subject: "An object name",
  });
  if (caption) errors.caption = caption;
  if (objectName) errors.objectName = objectName;
  return errors;
}

export function canPostAgain(lastPostAt: number | null, now: number): boolean {
  return lastPostAt === null || now - lastPostAt >= POST_COOLDOWN_MS;
}
