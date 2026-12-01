// Pure rules for account documents: no Firebase, no files. Kept separate so
// node:test can load it.

import { errorCode } from "@/core/errors/errorCode";
import { isRecord } from "@/core/validation/guards";

// What is kept on the phone for one account document.
export type CacheEnvelope = {
  data: unknown;
  clientUpdatedAt: number;
  // true while the copy has not been confirmed by Firestore yet.
  pending: boolean;
};

export type CloudCopy = { data: unknown; clientUpdatedAt: number };

// "cache" means the phone copy wins and is uploaded.
export type Decision = { use: "cloud" | "cache" | "none" };

export function cacheFileName(name: string, uid: string): string {
  return `cloud-${name}-${uid}.json`;
}

// Both copies carry `data` plus the client time of the edit; null when malformed.
function parseStamped(raw: unknown): (CloudCopy & { record: Record<string, unknown> }) | null {
  if (
    !isRecord(raw) ||
    typeof raw.clientUpdatedAt !== "number" ||
    !Number.isFinite(raw.clientUpdatedAt) ||
    !("data" in raw)
  ) {
    return null;
  }

  return { data: raw.data, clientUpdatedAt: raw.clientUpdatedAt, record: raw };
}

export function parseCacheEnvelope(raw: unknown): CacheEnvelope | null {
  const stamped = parseStamped(raw);
  if (!stamped) return null;

  return {
    data: stamped.data,
    clientUpdatedAt: stamped.clientUpdatedAt,
    pending: stamped.record.pending === true,
  };
}

// Reads the Firestore document body; null when it is missing or malformed.
export function parseCloudCopy(raw: unknown): CloudCopy | null {
  const stamped = parseStamped(raw);
  return stamped ? { data: stamped.data, clientUpdatedAt: stamped.clientUpdatedAt } : null;
}

// Which copy wins. A pending local edit is always pushed: device clocks differ,
// so timestamps are never compared across devices. A confirmed local copy is
// only pushed when the cloud has nothing, so data that exists only on the phone
// still reaches the account.
export function decideWinner(
  cloud: CloudCopy | null,
  cache: CacheEnvelope | null,
): Decision {
  if (!cloud && !cache) return { use: "none" };
  if (!cloud) return { use: "cache" };
  if (!cache) return { use: "cloud" };
  return { use: cache.pending ? "cache" : "cloud" };
}

// After a successful push: clear the pending flag unless a newer edit was
// saved while the push was in flight.
export function settleAfterPush(
  current: CacheEnvelope | null,
  pushedAt: number,
): CacheEnvelope | null {
  if (!current || current.clientUpdatedAt !== pushedAt) return current;
  return { ...current, pending: false };
}

const MESSAGES: Record<string, string> = {
  "permission-denied": "Your account data could not be saved. Please sign in again.",
  unauthenticated: "Please sign in to sync your data.",
  unavailable: "You are offline. Your changes are saved on this phone and will sync later.",
  "deadline-exceeded": "Syncing took too long. Your changes will sync later.",
  "resource-exhausted": "Syncing is busy right now. Your changes will sync later.",
  timeout: "Syncing took too long. Your changes will sync later.",
};

export function accountDocErrorMessage(error: unknown): string {
  return (
    MESSAGES[errorCode(error, "firestore")] ??
    "Your data could not be synced. It is saved on this phone and will sync later."
  );
}
