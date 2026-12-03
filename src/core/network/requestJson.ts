export type RequestErrorKind = "timeout" | "network" | "http";

/** Transport failure. Features map `kind`/`status` to their own friendly wording. */
export class RequestError extends Error {
  readonly kind: RequestErrorKind;
  readonly status?: number;

  constructor(kind: RequestErrorKind, message: string, status?: number) {
    super(message);
    this.name = "RequestError";
    this.kind = kind;
    this.status = status;
  }
}

export type RequestOptions = RequestInit & { timeoutMs?: number };

const DEFAULT_TIMEOUT_MS = 15_000;

/**
 * GETs (or sends `options`) and parses the JSON body. Throws RequestError.
 *
 * One deadline covers the request and reading the body: the body read is raced
 * against the abort too, because not every fetch implementation stops reading
 * a body when its signal aborts.
 */
export async function requestJson(
  url: string,
  { timeoutMs = DEFAULT_TIMEOUT_MS, signal, ...init }: RequestOptions = {},
): Promise<unknown> {
  const controller = new AbortController();
  const timedOut = new Promise<never>((_, reject) => {
    controller.signal.addEventListener(
      "abort",
      () => reject(new RequestError("timeout", "The request timed out.")),
      { once: true },
    );
  });
  timedOut.catch(() => undefined); // Only observed through the races below.
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const cancel = () => controller.abort();
  signal?.addEventListener("abort", cancel, { once: true });
  if (signal?.aborted) cancel();

  try {
    const response = await Promise.race([
      fetch(url, { ...init, signal: controller.signal }),
      timedOut,
    ]);
    if (!response.ok) {
      throw new RequestError("http", `The server answered HTTP ${response.status}.`, response.status);
    }
    const text = await Promise.race([response.text(), timedOut]);
    try {
      return JSON.parse(text) as unknown;
    } catch {
      // The server answered, but with something unusable: not a connection problem.
      throw new RequestError("http", "The server sent an unreadable response.", response.status);
    }
  } catch (failure) {
    if (failure instanceof RequestError && !signal?.aborted) throw failure;
    // The caller cancelled: their abort reason is theirs to handle.
    if (signal?.aborted) throw signal.reason ?? failure;
    if (controller.signal.aborted) throw new RequestError("timeout", "The request timed out.");
    throw new RequestError("network", "The request could not be completed.");
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener("abort", cancel);
  }
}
