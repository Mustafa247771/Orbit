export type TrailingThrottle = {
  /** Runs now when the window is over; otherwise once when it ends. */
  trigger: () => void;
  /** Runs now, ignoring the window. */
  runNow: () => void;
  cancel: () => void;
};

/**
 * Runs `task` at most once per window, and never drops the last trigger: a
 * trigger inside a window runs when the window ends. Runs never overlap; a
 * trigger during a run runs again right after it.
 */
export function createTrailingThrottle(
  task: () => Promise<void>,
  windowMs: number,
): TrailingThrottle {
  let lastStart = -Infinity;
  let timer: ReturnType<typeof setTimeout> | null = null;
  let running = false;
  let again = false;
  let cancelled = false;

  async function start() {
    lastStart = Date.now();
    if (running) {
      again = true;
      return;
    }
    running = true;
    do {
      again = false;
      // A failed run is retried by the next trigger.
      await task().catch(() => undefined);
    } while (again && !cancelled);
    running = false;
  }

  function trigger() {
    if (cancelled || timer) return;
    const wait = lastStart + windowMs - Date.now();
    if (wait <= 0) {
      void start();
      return;
    }
    timer = setTimeout(() => {
      timer = null;
      if (!cancelled) void start();
    }, wait);
  }

  function runNow() {
    if (cancelled) return;
    if (timer) clearTimeout(timer);
    timer = null;
    void start();
  }

  function cancel() {
    cancelled = true;
    if (timer) clearTimeout(timer);
    timer = null;
  }

  return { trigger, runNow, cancel };
}
