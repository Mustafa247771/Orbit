import { useState } from "react";

import { communityErrorMessage } from "../model/communityErrors";
import { REPORT_REASONS, type ReportReason } from "../model/communityTypes";
import { report } from "../model/FirestoreCommunityRepository";
import { REPORT_NOTE_MAX, validateReport, type ReportErrors } from "../model/reportValidation";
import { counterView } from "./communityViews";

export function useReport(uid: string | null) {
  const [postId, setPostId] = useState<string | null>(null);
  const [reason, setReason] = useState<ReportReason | null>(null);
  const [note, setNote] = useState("");
  const [errors, setErrors] = useState<ReportErrors>({});
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    if (busy || !postId) return;
    const problems = validateReport({ reason, note });
    setErrors(problems);
    setError(null);
    if (Object.keys(problems).length || !reason) return;
    if (!uid) {
      setError("Sign in to report a post.");
      return;
    }
    setBusy(true);
    try {
      await report(postId, uid, reason, note);
      setPostId(null);
      setNotice("Report sent. Thank you for helping care for the community.");
    } catch (failure) {
      setError(communityErrorMessage(failure));
    } finally {
      setBusy(false);
    }
  };

  return {
    postId,
    reason,
    reasons: REPORT_REASONS,
    note,
    noteCounter: counterView(note, REPORT_NOTE_MAX),
    errors,
    error,
    notice,
    busy,
    open: (id: string) => {
      if (busy) return;
      setPostId(id);
      setReason(null);
      setNote("");
      setErrors({});
      setError(null);
      setNotice(null);
    },
    close: () => {
      if (!busy) setPostId(null);
    },
    setReason: (value: ReportReason) => {
      setReason(value);
      setErrors((current) => ({ ...current, reason: undefined }));
    },
    setNote: (value: string) => {
      setNote(value);
      setErrors((current) => ({ ...current, note: undefined }));
    },
    submit: () => void submit(),
  };
}
