import { File, Paths } from "expo-file-system";

// Shared by jsonFile (document area: durable app data) and jsonCache (cache
// area: disposable network responses the OS may clear). Import those instead.

export type JsonArea = "document" | "cache";

let temporaryCount = 0;

const fileIn = (area: JsonArea, name: string) =>
  new File(area === "document" ? Paths.document : Paths.cache, name);

/** Null when the file is missing, unreadable or not valid JSON. */
export async function readJsonIn(area: JsonArea, name: string): Promise<unknown> {
  const file = fileIn(area, name);
  if (!file.exists) return null;

  try {
    return JSON.parse(await file.text()) as unknown;
  } catch {
    return null;
  }
}

// A uniquely named temporary file, then a move: a crash or an overlapping
// write never leaves half a file behind.
export async function writeJsonIn(area: JsonArea, name: string, value: unknown): Promise<void> {
  const file = fileIn(area, name);
  const temporary = fileIn(area, `${name}.${++temporaryCount}.tmp`);

  temporary.create({ overwrite: true, intermediates: true });
  try {
    await temporary.write(JSON.stringify(value));
    await temporary.move(file, { overwrite: true });
  } catch (error) {
    if (temporary.exists) temporary.delete();
    throw error;
  }
}

/** Removing a file that is not there is fine. */
export async function removeJsonIn(area: JsonArea, name: string): Promise<void> {
  const file = fileIn(area, name);
  if (file.exists) file.delete();
}
