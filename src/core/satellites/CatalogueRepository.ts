import { enqueueByKey } from "@/core/async/keyedQueue";
import { RequestError } from "@/core/network/requestJson";
import { readJson, writeJson } from "@/core/storage/jsonFile";
import * as celesTrak from "./CelesTrakService";
import {
  buildCatalogue,
  failureMessage,
  parseKinds,
  parseRecords,
} from "./catalogueParsing";
import {
  COLLECTIONS,
  type Catalogue,
  type CatalogueSnapshot,
  type Group,
  type Types,
} from "./catalogueTypes";
import { parseElements, type SatelliteElements } from "./SatelliteData";

export type ElementsResult = {
  elements: SatelliteElements;
  fetchedAt: number;
  stale: boolean;
};
type SavedElements = Omit<ElementsResult, "stale">;
type SavedFile = {
  version: number;
  groups: Record<string, Group>;
  types: Types;
  objects?: Record<string, SavedElements>;
};

const FILE_NAME = "celestrak-catalogue.json";
export const GROUP_TTL_MS = 2 * 60 * 60 * 1000;
const TYPES_TTL_MS = 24 * 60 * 60 * 1000;
const MAX_STALE_MS = 48 * 60 * 60 * 1000;
const RETRY_DELAY_MS = 5 * 60_000;
// CelesTrak refuses re-downloads (HTTP 403) until its next 2-hour update, so repeated
// 403s from one address, or a server that keeps erroring, should not be hammered.
const HTTP_RETRY_DELAY_MS = 30 * 60_000;

const groups: Record<string, Group> = {};
const objects: Record<string, SavedElements> = {};
let types: Types = { fetchedAt: 0, kinds: {} };
let catalogue: Catalogue | null = null;
let ready: Promise<void> | null = null;
let pending: Promise<CatalogueSnapshot> | null = null;
const objectRequests = new Map<number, Promise<ElementsResult>>();
let error: string | null = null;
let saveError: string | null = null;
let dirty = false;
let revision = 0;
// An HTTP failure other than 403 pauses automatic downloads until the user retries.
let retryAt = 0;

function fresh(fetchedAt: number | undefined, ttl: number) {
  const age = Date.now() - (fetchedAt ?? 0);
  return age >= 0 && age < ttl;
}

export async function readCached(): Promise<CatalogueSnapshot> {
  ready ??= load();
  await ready;
  return snapshot();
}

export function needsRefresh() {
  return dirty || (Date.now() >= retryAt && due().length > 0);
}

export function refresh(retry = false): Promise<CatalogueSnapshot> {
  pending ??= update(retry).finally(() => {
    pending = null;
  });
  return pending;
}

function snapshot(): CatalogueSnapshot {
  return {
    catalogue,
    error: [error, saveError].filter(Boolean).join(" ") || null,
  };
}

function due() {
  const keys: string[] = COLLECTIONS.filter(
    (item) => !fresh(groups[item.key]?.fetchedAt, GROUP_TTL_MS),
  ).map((item) => item.key);
  if (!fresh(types.fetchedAt, TYPES_TTL_MS)) keys.push("types");
  return keys;
}

async function load() {
  try {
    const saved = (await readJson(FILE_NAME)) as SavedFile | null;
    if (saved) {
      if (saved.version !== 1) throw new Error("Unknown catalogue version.");
      for (const { key } of COLLECTIONS) {
        const group = saved.groups[key];
        if (group && Number.isFinite(group.fetchedAt))
          groups[key] = {
            fetchedAt: group.fetchedAt,
            records: await parseRecords(group.records),
          };
      }
      for (const [id, entry] of Object.entries(saved.objects ?? {})) {
        const elements = parseElements(entry.elements);
        if (
          elements &&
          Number(elements.NORAD_CAT_ID) === Number(id) &&
          Number.isFinite(entry.fetchedAt)
        )
          objects[id] = { elements, fetchedAt: entry.fetchedAt };
      }
      types = {
        fetchedAt: saved.types.fetchedAt,
        kinds: { ...saved.types.kinds },
      };
    }
  } catch {
    error = "The saved catalogue could not be read.";
  }
  catalogue = buildCatalogue(groups, types);
}

function persist() {
  return enqueueByKey(FILE_NAME, async () => {
    const savingRevision = revision;
    try {
      await writeJson(FILE_NAME, { version: 1, groups, types, objects });
      dirty = revision !== savingRevision;
      saveError = null;
    } catch {
      saveError =
        "The catalogue could not be saved. Check your device storage.";
    }
  });
}

async function fetchOne(key: string) {
  if (key === "types") {
    types = {
      fetchedAt: Date.now(),
      kinds: parseKinds(await celesTrak.getObjectTypes()),
    };
  } else {
    const records = await parseRecords(await celesTrak.getGroup(key));
    groups[key] = { fetchedAt: Date.now(), records };
  }
}

const serverAnswered = (failure: unknown): failure is RequestError =>
  failure instanceof RequestError && failure.kind === "http";

function retryDelay(failure: unknown) {
  if (!serverAnswered(failure)) return RETRY_DELAY_MS;
  return HTTP_RETRY_DELAY_MS;
}

async function update(retry: boolean): Promise<CatalogueSnapshot> {
  await readCached();
  let changed = false;
  if (retry || Date.now() >= retryAt) {
    error = null;
    retryAt = 0;
    for (const key of due()) {
      try {
        await fetchOne(key);
        dirty = true;
        revision++;
        changed = true;
      } catch (failure) {
        const label =
          COLLECTIONS.find((item) => item.key === key)?.label ??
          "object classifications";
        error ??= failureMessage(label, failure);
        retryAt = Math.max(retryAt, Date.now() + retryDelay(failure));
        // Another server error may be limited to one group, so keep going. A 403
        // can mean CelesTrak is refusing this address, and no connection means
        // nothing else will work either.
        if (!serverAnswered(failure) || failure.status === 403) break;
      }
    }
  }
  // The globe keys on this object, so a new one would drop its orbit cache.
  if (changed) catalogue = buildCatalogue(groups, types);
  if (dirty) {
    await persist();
  }
  return snapshot();
}

function cachedElements(id: number): SavedElements | null {
  let best = objects[id] ?? null;
  for (const group of Object.values(groups)) {
    const elements = group.records.find(
      (record) => Number(record.NORAD_CAT_ID) === id,
    );
    if (
      elements &&
      (!best ||
        elements.EPOCH > best.elements.EPOCH ||
        (elements.EPOCH === best.elements.EPOCH &&
          group.fetchedAt > best.fetchedAt))
    )
      best = { elements, fetchedAt: group.fetchedAt };
  }
  return best;
}

async function loadElements(id: number): Promise<ElementsResult> {
  await readCached();
  const cached = cachedElements(id);
  if (cached && fresh(cached.fetchedAt, GROUP_TTL_MS))
    return { ...cached, stale: false };
  try {
    const records = await parseRecords(await celesTrak.getObject(id));
    const elements = records.find(
      (record) => Number(record.NORAD_CAT_ID) === id,
    );
    if (!elements)
      throw new Error(`No usable orbital data was returned for NORAD ${id}.`);
    const result = { elements, fetchedAt: Date.now() };
    objects[id] = result;
    dirty = true;
    revision++;
    await persist();
    return { ...result, stale: false };
  } catch (failure) {
    if (cached && fresh(cached.fetchedAt, MAX_STALE_MS))
      return { ...cached, stale: true };
    throw new Error(failureMessage(`NORAD ${id}`, failure));
  }
}

export function getElements(id: number): Promise<ElementsResult> {
  if (!Number.isSafeInteger(id) || id < 1)
    return Promise.reject(new Error("Invalid NORAD ID."));
  const existing = objectRequests.get(id);
  if (existing) return existing;
  const request = loadElements(id).finally(() => objectRequests.delete(id));
  objectRequests.set(id, request);
  return request;
}
