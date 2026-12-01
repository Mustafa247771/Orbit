export type LengthRule = {
  min: number;
  max: number;
  /** What the user is typing, as it reads in a sentence: "Your name", "A caption". */
  subject: string;
};

/** A friendly problem with the trimmed length of `value`, or null when it fits. */
export function lengthProblem(value: string, { min, max, subject }: LengthRule): string | null {
  const length = value.trim().length;

  if (length === 0) return `${subject} cannot be empty.`;
  if (length < min) {
    return `${subject} must be at least ${min} character${min === 1 ? "" : "s"}.`;
  }
  if (length > max) return `${subject} must be ${max} characters or fewer.`;
  return null;
}
