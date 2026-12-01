/**
 * Rejects with an Error carrying `code` when `promise` has not settled within
 * `ms`. The underlying work is not cancelled; use an AbortSignal for that.
 */
export function withTimeout<T>(promise: Promise<T>, ms: number, code = "timeout"): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(
      () => reject(Object.assign(new Error("Timed out."), { code })),
      ms,
    );

    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error: unknown) => {
        clearTimeout(timer);
        reject(error);
      },
    );
  });
}
