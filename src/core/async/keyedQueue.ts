const tails = new Map<string, Promise<void>>();

/**
 * Runs tasks that share a key one at a time, in call order. A rejected task
 * never blocks the next one; the caller still receives its rejection.
 */
export function enqueueByKey<T>(key: string, task: () => Promise<T>): Promise<T> {
  const next = (tails.get(key) ?? Promise.resolve()).then(task);
  const tail = next.then(
    () => undefined,
    () => undefined,
  );

  tails.set(key, tail);
  void tail.then(() => {
    if (tails.get(key) === tail) tails.delete(key);
  });
  return next;
}
