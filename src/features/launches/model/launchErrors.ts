import { RequestError } from "@/core/network/requestJson";

export const NO_LAUNCHES_MESSAGE = "No upcoming launches were returned.";

/** Plain wording for whatever stopped the launch list from loading. */
export function launchErrorMessage(failure: unknown): string {
  if (failure instanceof RequestError) {
    if (failure.status === 429) {
      return "The launch service is limiting requests right now. Try again later.";
    }
    if (failure.kind === "timeout") return "The launch service took too long to answer.";
    if (failure.kind === "network") {
      return "Could not reach the launch service. Check your connection.";
    }
    return "The launch service is having trouble. Try again later.";
  }
  if (failure instanceof Error && failure.message === NO_LAUNCHES_MESSAGE) {
    return NO_LAUNCHES_MESSAGE;
  }
  return "Launch data is unavailable right now.";
}
