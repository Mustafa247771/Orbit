import { lengthProblem } from "@/core/validation/length";
import { REPORT_REASONS } from "./communityTypes";

export const REPORT_NOTE_MAX = 200;

export type ReportErrors = Partial<Record<"reason" | "note", string>>;

export function validateReport(input: {
  reason: string | null;
  note: string;
}): ReportErrors {
  const errors: ReportErrors = {};

  if (!REPORT_REASONS.some((item) => item.value === input.reason)) {
    errors.reason = "Choose a reason for your report.";
  }
  const note = input.note.trim()
    ? lengthProblem(input.note, { min: 0, max: REPORT_NOTE_MAX, subject: "A note" })
    : null;
  if (note) errors.note = note;
  return errors;
}
