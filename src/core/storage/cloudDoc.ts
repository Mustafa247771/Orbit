import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  serverTimestamp,
  setDoc,
  type DocumentSnapshot,
} from "firebase/firestore";

import { enqueueByKey } from "@/core/async/keyedQueue";
import { withTimeout } from "@/core/async/withTimeout";
import { getFirebaseAuth } from "@/core/firebase/client";
import { getDb } from "@/core/firebase/firestore";

import {
  accountDocErrorMessage,
  cacheFileName,
  decideWinner,
  parseCacheEnvelope,
  parseCloudCopy,
  settleAfterPush,
  type CacheEnvelope,
} from "./cloudDocModel";
import { readJson, removeJson, writeJson } from "./jsonFile";

// Account documents live at userData/{uid}/docs/{name} in Firestore and are
// cached on the phone as cloud-{name}-{uid}.json. The phone copy is written
// first, so the app works offline and a failed upload is retried later.

const TIMEOUT_MS = 8000;

export type ReadResult<T> = {
  value: T;
  source: "cloud" | "cache";
  error: string | null;
  /**
   * False when `value` is only parse(null) defaults because neither the cloud
   * nor a phone copy could be read. Never save over such a value: the account
   * may hold real data.
   */
  initialized: boolean;
};

export type WriteResult = { synced: boolean; error: string | null };

const writeCounts = new Map<string, number>();
const latestWrites = new Map<string, Promise<WriteResult | null>>();

const keyOf = (uid: string, name: string) => `${uid}/${name}`;
const docRef = (uid: string, name: string) =>
  doc(getDb(), "userData", uid, "docs", name);

// One task at a time per (uid, name); a failed task never blocks the next.
// Every network call waits at most TIMEOUT_MS, so a queue cannot stall for good.
function enqueue<R>(uid: string, name: string, task: () => Promise<R>): Promise<R> {
  return enqueueByKey(`cloudDoc:${keyOf(uid, name)}`, task);
}

const timed = <R>(promise: Promise<R>) => withTimeout(promise, TIMEOUT_MS);

// The rules only allow the signed-in owner, so a call for any other account
// (for example after sign-out) stays on the phone instead of waiting for a refusal.
function assertSignedInAs(uid: string) {
  if (getFirebaseAuth().currentUser?.uid !== uid) {
    throw Object.assign(new Error("Not signed in."), { code: "unauthenticated" });
  }
}

async function loadCache(uid: string, name: string): Promise<CacheEnvelope | null> {
  return parseCacheEnvelope(await readJson(cacheFileName(name, uid)));
}

async function saveCache(uid: string, name: string, envelope: CacheEnvelope): Promise<boolean> {
  try {
    await writeJson(cacheFileName(name, uid), envelope);
    return true;
  } catch {
    return false;
  }
}

// Firestore rejects undefined and class instances; a JSON round trip drops them.
function toJson(value: unknown): unknown {
  return value === undefined ? null : JSON.parse(JSON.stringify(value));
}

function fetchSnapshot(uid: string, name: string): Promise<DocumentSnapshot> {
  assertSignedInAs(uid);
  return timed(getDoc(docRef(uid, name)));
}

async function push(uid: string, name: string, data: unknown, clientUpdatedAt: number) {
  assertSignedInAs(uid);
  await timed(
    setDoc(docRef(uid, name), {
      data: toJson(data),
      updatedAt: serverTimestamp(),
      clientUpdatedAt,
    }),
  );
}

// Clears the pending flag after an upload, unless a newer edit was saved meanwhile.
async function confirmPushed(uid: string, name: string, pushedAt: number) {
  const settled = settleAfterPush(await loadCache(uid, name), pushedAt);

  if (settled) await saveCache(uid, name, settled);
}

// Saves on the phone first, then uploads. Must run inside the queue. Throws only
// when the change is saved nowhere.
async function saveAndPush(uid: string, name: string, data: unknown): Promise<WriteResult> {
  const at = Date.now();

  const cached = await saveCache(uid, name, { data, clientUpdatedAt: at, pending: true });

  try {
    await push(uid, name, data, at);
  } catch (failure) {
    // Neither the phone nor the account has the change: a real failure.
    if (!cached) throw new Error("Your change could not be saved.");
    return { synced: false, error: accountDocErrorMessage(failure) };
  }

  await confirmPushed(uid, name, at);
  return { synced: true, error: null };
}

// A pending phone edit wins; otherwise the cloud copy does. When nothing exists
// anywhere, parse receives null and should return defaults.
export async function readAccountDoc<T>(
  uid: string,
  name: string,
  parse: (raw: unknown) => T,
): Promise<ReadResult<T>> {
  return enqueue(uid, name, async () => {
    const cache = await loadCache(uid, name);
    let cloud: ReturnType<typeof parseCloudCopy> = null;

    // A pending edit wins whatever the cloud holds, so no fetch is needed.
    if (!cache?.pending) {
      try {
        const snapshot = await fetchSnapshot(uid, name);

        cloud = snapshot.exists() ? parseCloudCopy(snapshot.data()) : null;
      } catch (failure) {
        return {
          value: parse(cache ? cache.data : null),
          source: "cache" as const,
          error: accountDocErrorMessage(failure),
          initialized: cache !== null,
        };
      }
    }

    const { use } = decideWinner(cloud, cache);

    if (use === "cloud" && cloud) {
      await saveCache(uid, name, {
        data: cloud.data,
        clientUpdatedAt: cloud.clientUpdatedAt,
        pending: false,
      });
      return { value: parse(cloud.data), source: "cloud" as const, error: null, initialized: true };
    }

    if (use === "cache" && cache) {
      // The phone copy wins: upload it.
      try {
        await push(uid, name, cache.data, cache.clientUpdatedAt);
        await confirmPushed(uid, name, cache.clientUpdatedAt);
        return { value: parse(cache.data), source: "cloud" as const, error: null, initialized: true };
      } catch (failure) {
        return {
          value: parse(cache.data),
          source: "cache" as const,
          error: accountDocErrorMessage(failure),
          initialized: true,
        };
      }
    }

    // The cloud answered and nothing exists anywhere: an authoritative empty document.
    return { value: parse(null), source: "cloud" as const, error: null, initialized: true };
  });
}

// Saves on the phone first, then uploads. A failed upload stays pending and is
// retried by the next read or write. Callers save the whole document, so a
// write still queued when a newer one arrives is skipped and reports the newer
// write's result: offline, several quick edits cost one wait, not one each.
export async function writeAccountDoc<T>(
  uid: string,
  name: string,
  value: T,
): Promise<WriteResult> {
  const key = keyOf(uid, name);
  const turn = (writeCounts.get(key) ?? 0) + 1;
  const data = toJson(value);

  writeCounts.set(key, turn);

  const done = enqueue<WriteResult | null>(uid, name, async () =>
    writeCounts.get(key) === turn ? saveAndPush(uid, name, data) : null,
  );

  latestWrites.set(key, done);

  let awaited = done;
  let result = await done;

  while (result === null) {
    const latest = latestWrites.get(key);

    // No newer write to report: deleteAccountDocs dropped this one. Awaiting
    // the same settled promise again would spin forever.
    if (!latest || latest === awaited) return { synced: false, error: null };
    awaited = latest;
    result = await latest;
  }
  return result;
}

// Every document in the account's collection, plus any this session saved
// only on the phone so far.
async function accountDocNames(uid: string): Promise<string[]> {
  assertSignedInAs(uid);
  const snapshot = await timed(getDocs(collection(getDb(), "userData", uid, "docs")));
  const names = new Set(snapshot.docs.map((entry) => entry.id));

  for (const key of writeCounts.keys()) {
    if (key.startsWith(`${uid}/`)) names.add(key.slice(uid.length + 1));
  }
  return [...names];
}

/**
 * Deletes every account document of `uid` in the cloud and its phone copy.
 * Writes still queued for those documents are dropped. A phone copy is kept
 * when its cloud delete fails, so the caller can retry.
 */
export async function deleteAccountDocs(uid: string): Promise<{ error: string | null }> {
  let names: string[];
  try {
    names = await accountDocNames(uid);
  } catch (failure) {
    return { error: accountDocErrorMessage(failure) };
  }

  let error: string | null = null;

  for (const name of names) {
    const key = keyOf(uid, name);

    // Edits still waiting in the queue must not bring the document back.
    writeCounts.set(key, (writeCounts.get(key) ?? 0) + 1);
    await enqueue(uid, name, async () => {
      try {
        assertSignedInAs(uid);
        await timed(deleteDoc(docRef(uid, name)));
        await removeJson(cacheFileName(name, uid));
      } catch (failure) {
        error = accountDocErrorMessage(failure);
      }
    });
  }

  return { error };
}
