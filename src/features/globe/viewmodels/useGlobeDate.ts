import { useCallback, useState } from "react";

// The date the 3D scene shows: live, or frozen at the moment reduce motion turned on.
export function useGlobeDate(reduceMotion: boolean): () => Date {
  const [frozenAt, setFrozenAt] = useState<Date | null>(() =>
    reduceMotion ? new Date() : null,
  );
  if (reduceMotion !== (frozenAt !== null))
    setFrozenAt(reduceMotion ? new Date() : null);
  return useCallback(() => frozenAt ?? new Date(), [frozenAt]);
}
