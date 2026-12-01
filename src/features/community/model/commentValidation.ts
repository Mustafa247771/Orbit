import { lengthProblem } from "@/core/validation/length";

export const COMMENT_MAX = 300;

export function validateComment(text: string): string | null {
  return lengthProblem(text, { min: 1, max: COMMENT_MAX, subject: "A comment" });
}
