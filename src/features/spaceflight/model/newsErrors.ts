import { RequestError } from "@/core/network/requestJson";

/** Plain wording for whatever stopped the news from loading. */
export function newsErrorMessage(failure: unknown): string {
  if (failure instanceof RequestError) {
    if (failure.status === 429) {
      return "The news service is limiting requests right now. Try again later.";
    }
    if (failure.kind === "timeout") return "The news service took too long to answer.";
    if (failure.kind === "network") {
      return "Could not reach the news service. Check your connection.";
    }
    return "The news service is having trouble. Try again later.";
  }
  return "News is unavailable right now.";
}
