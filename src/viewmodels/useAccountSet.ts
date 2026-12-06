import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import {
  accountSetState,
  enqueueMutation,
  nextWrite,
  settleWrite,
  visibleItems,
  type AccountSetState,
  type SetMutation,
} from "@/core/storage/accountSetModel";
import { readAccountDoc, writeAccountDoc } from "@/core/storage/cloudDoc";

export type AccountSetMessages = {
  loadFailed: string;
  saveFailed: string;
  notReady: string;
};

export type AccountSetOptions<T> = {
  /** Reads the stored document; null (nothing saved) should give []. */
  parse: (raw: unknown) => T[];
  idOf: (item: T) => string;
  messages?: Partial<AccountSetMessages>;
  maxItems?: number;
  offlineNotice?: string;
};

export type AccountSet<T> = {
  items: T[];
  /** False while the signed-in account's list is still loading. */
  loaded: boolean;
  error: string | null;
  notice: string | null;
  has: (id: string) => boolean;
  /** False when the change was refused (list not loaded, guest) and nothing was queued. */
  toggle: (item: T) => boolean;
  add: (item: T) => void;
  remove: (id: string) => void;
  /** Loads again, e.g. after the list could not be loaded. */
  retry: () => void;
};

const MESSAGES: AccountSetMessages = {
  loadFailed:
    "Your saved items could not be loaded. Check your connection and try again.",
  saveFailed: "Your change could not be saved. Please try again.",
  notReady: "Your saved items are still loading. Try again in a moment.",
};

type Snapshot<T> = {
  uid: string;
  state: AccountSetState<T>;
  // False when neither the account nor the phone had a readable copy:
  // saving then could overwrite real data, so changes are refused.
  initialized: boolean;
  offline: boolean;
};

type Problem = { uid: string; message: string };

/**
 * A per-account list stored as the account document `docName`, with optimistic
 * changes saved one at a time. Guests (uid null) get an empty, read-only list.
 */
export function useAccountSet<T>(
  uid: string | null,
  docName: string,
  { parse, idOf, messages, maxItems, offlineNotice }: AccountSetOptions<T>,
): AccountSet<T> {
  const [snapshot, setSnapshot] = useState<Snapshot<T> | null>(null);
  const [problem, setProblem] = useState<Problem | null>(null);
  const [loads, setLoads] = useState(0);
  const [seenUid, setSeenUid] = useState(uid);
  const latest = useRef<Snapshot<T> | null>(null);
  const writing = useRef(false);
  // Callers may pass inline functions; effects read the latest ones from here.
  const options = useRef({
    parse,
    idOf,
    maxItems,
    text: { ...MESSAGES, ...messages },
  });

  useEffect(() => {
    options.current = {
      parse,
      idOf,
      maxItems,
      text: { ...MESSAGES, ...messages },
    };
  });

  // A new sign-in (even as the same account) loads again before anything is shown.
  if (seenUid !== uid) {
    setSeenUid(uid);
    setSnapshot(null);
    setProblem(null);
  }

  const show = useCallback((next: Snapshot<T>) => {
    latest.current = next;
    setSnapshot(next);
  }, []);

  useEffect(() => {
    if (latest.current?.uid !== uid) latest.current = null;
    if (uid === null) return;
    let cancelled = false;

    const finish = (items: T[], initialized: boolean, offline: boolean) => {
      if (cancelled) return;
      // A reload never replaces a list that still has unsaved changes.
      if (
        latest.current?.uid === uid &&
        latest.current.state.pending.length > 0
      )
        return;
      show({ uid, state: accountSetState(items), initialized, offline });
      setProblem(
        initialized ? null : { uid, message: options.current.text.loadFailed },
      );
    };

    readAccountDoc(uid, docName, (raw) => options.current.parse(raw)).then(
      (result) =>
        finish(result.value, result.initialized, result.source === "cache"),
      () => finish([], false, false),
    );
    return () => {
      cancelled = true;
    };
  }, [uid, docName, loads, show]);

  // Saves pending mutations one at a time, each against the committed list.
  const drain = useCallback(async () => {
    if (writing.current) return;
    writing.current = true;
    try {
      for (;;) {
        const current = latest.current;
        const { idOf: id, text, maxItems: cap } = options.current;
        const items = current?.initialized
          ? nextWrite(current.state, id, cap)
          : null;
        if (!current || !items) return;

        const saved = await writeAccountDoc(current.uid, docName, items).then(
          (result) => result,
          () => null,
        );
        const now = latest.current;
        if (now?.uid !== current.uid) continue;
        const state = settleWrite(now.state, saved !== null, id, cap);
        show({ ...now, state, offline: saved ? !saved.synced : now.offline });
        if (!saved) setProblem({ uid: current.uid, message: text.saveFailed });
      }
    } finally {
      writing.current = false;
    }
  }, [docName, show]);

  const mutate = useCallback(
    (mutation: SetMutation<T>): boolean => {
      if (uid === null) return false;
      const current = latest.current;
      const { text } = options.current;
      if (current?.uid !== uid || !current.initialized) {
        setProblem({
          uid,
          message: current?.uid === uid ? text.loadFailed : text.notReady,
        });
        return false;
      }
      show({ ...current, state: enqueueMutation(current.state, mutation) });
      setProblem(null);
      void drain();
      return true;
    },
    [uid, show, drain],
  );

  const add = useCallback((item: T) => mutate({ type: "add", item }), [mutate]);
  const remove = useCallback(
    (id: string) => mutate({ type: "remove", id }),
    [mutate],
  );
  const toggle = useCallback(
    (item: T) => {
      const current = latest.current;
      const { idOf: id } = options.current;
      const key = id(item);
      const present =
        current !== null &&
        visibleItems(current.state, id, options.current.maxItems).some(
          (entry) => id(entry) === key,
        );
      return mutate(present ? { type: "remove", id: key } : { type: "add", item });
    },
    [mutate],
  );
  const retry = useCallback(() => {
    setProblem(null);
    setLoads((count) => count + 1);
  }, []);

  const mine = snapshot?.uid === uid ? snapshot : null;
  const items = useMemo(
    () => (mine ? visibleItems(mine.state, idOf, maxItems) : []),
    [mine, idOf, maxItems],
  );
  const ids = useMemo(() => new Set(items.map(idOf)), [items, idOf]);

  return {
    items,
    loaded: uid === null || mine !== null,
    error: problem?.uid === uid ? problem.message : null,
    notice: mine?.initialized && mine.offline ? (offlineNotice ?? null) : null,
    has: (id: string) => ids.has(id),
    toggle,
    add,
    remove,
    retry,
  };
}
