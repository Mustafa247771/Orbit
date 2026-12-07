import { Directory, File, Paths } from "expo-file-system";

const FOLDER = "sightings";

/**
 * Copies the picked photo into the journal folder and returns its path
 * relative to Paths.document. iOS can move the app container on update,
 * so an absolute URI saved today may point nowhere tomorrow.
 */
export async function persistPhoto(uri: string, id: string): Promise<string> {
  const directory = new Directory(Paths.document, FOLDER);
  directory.create({ idempotent: true, intermediates: true });
  const extension =
    uri
      .match(/\.(jpe?g|png|heic|webp)(?:\?|$)/i)?.[1]
      .toLowerCase()
      .replace("jpeg", "jpg") ?? "jpg";
  const name = `${id}.${extension}`;
  await new File(uri).copy(new File(directory, name));
  return `${FOLDER}/${name}`;
}

/**
 * The journal-relative path of a stored photo, or null if it is not one of
 * ours. Older records hold an absolute URI from a possibly stale container;
 * the part from `sightings/` on still names the file.
 */
export function journalPhotoPath(stored: string): string | null {
  return stored.match(/(?:^|\/)(sightings\/[^/?#]+)$/)?.[1] ?? null;
}

/** A URI that points at the photo inside the current app container. */
export function resolvePhotoUri(stored: string): string {
  const path = journalPhotoPath(stored);
  return path ? new File(Paths.document, path).uri : stored;
}
