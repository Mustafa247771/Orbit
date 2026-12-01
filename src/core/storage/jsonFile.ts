import { readJsonIn, removeJsonIn, writeJsonIn } from "./jsonStore";

// Durable app data (account caches, journals, ledgers) in the document area.

/** Null when the file is missing, unreadable or not valid JSON. */
export function readJson(name: string): Promise<unknown> {
  return readJsonIn("document", name);
}

export function writeJson(name: string, value: unknown): Promise<void> {
  return writeJsonIn("document", name, value);
}

export function removeJson(name: string): Promise<void> {
  return removeJsonIn("document", name);
}
