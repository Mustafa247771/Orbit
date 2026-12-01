import { readJsonIn, removeJsonIn, writeJsonIn } from "./jsonStore";

// Disposable network responses (orbits, weather, launches) in the cache area,
// apart from account documents; the OS may clear them.

/** Null when the file is missing, unreadable or not valid JSON. */
export function readJson(name: string): Promise<unknown> {
  return readJsonIn("cache", name);
}

export function writeJson(name: string, value: unknown): Promise<void> {
  return writeJsonIn("cache", name, value);
}

export function removeJson(name: string): Promise<void> {
  return removeJsonIn("cache", name);
}
