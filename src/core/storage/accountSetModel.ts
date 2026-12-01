// Pure queue logic for a per-account set of items (favourites, following ids,
// saved articles). Mutations queue against the last COMMITTED list, never
// against an optimistic snapshot, so a failed earlier save cannot sneak back in
// with a later one: storage and screen always agree.

export type SetMutation<T> =
  { type: "add"; item: T } | { type: "remove"; id: string };

export type AccountSetState<T> = {
  /** The list as last loaded or confirmed saved. */
  committed: T[];
  /** Mutations not saved yet, oldest first. */
  pending: SetMutation<T>[];
};

export type IdOf<T> = (item: T) => string;

export function accountSetState<T>(committed: T[]): AccountSetState<T> {
  return { committed, pending: [] };
}

/** Adding puts the item first (replacing an entry with the same id); removing drops it. */
export function applyMutation<T>(
  items: readonly T[],
  mutation: SetMutation<T>,
  idOf: IdOf<T>,
  maxItems?: number,
): T[] {
  if (mutation.type === "remove")
    return items.filter((item) => idOf(item) !== mutation.id);
  const id = idOf(mutation.item);
  return [mutation.item, ...items.filter((item) => idOf(item) !== id)].slice(
    0,
    maxItems,
  );
}

export function enqueueMutation<T>(
  state: AccountSetState<T>,
  mutation: SetMutation<T>,
): AccountSetState<T> {
  return { ...state, pending: [...state.pending, mutation] };
}

/** The optimistic list: committed items with every pending mutation replayed. */
export function visibleItems<T>(
  state: AccountSetState<T>,
  idOf: IdOf<T>,
  maxItems?: number,
): T[] {
  return state.pending.reduce<T[]>(
    (items, mutation) => applyMutation(items, mutation, idOf, maxItems),
    state.committed,
  );
}

/** The list to save for the oldest pending mutation, or null when nothing is pending. */
export function nextWrite<T>(
  state: AccountSetState<T>,
  idOf: IdOf<T>,
  maxItems?: number,
): T[] | null {
  const [mutation] = state.pending;
  return mutation
    ? applyMutation(state.committed, mutation, idOf, maxItems)
    : null;
}

/** After saving the oldest pending mutation: commit it, or drop it when the save failed. */
export function settleWrite<T>(
  state: AccountSetState<T>,
  saved: boolean,
  idOf: IdOf<T>,
  maxItems?: number,
): AccountSetState<T> {
  const [mutation, ...rest] = state.pending;
  if (!mutation) return state;
  return {
    committed: saved
      ? applyMutation(state.committed, mutation, idOf, maxItems)
      : state.committed,
    pending: rest,
  };
}
