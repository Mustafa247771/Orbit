import { lengthProblem } from "@/core/validation/length";
import { CAPTION_MAX } from "@/features/community/model/postValidation";

/** An empty caption is fine; a long one must still fit a community post. */
export function captionProblem(caption: string): string | null {
  if (!caption.trim()) return null;
  return lengthProblem(caption, { min: 1, max: CAPTION_MAX, subject: "The caption" });
}
