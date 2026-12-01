import { Directory, File, Paths } from "expo-file-system";

export async function persistPhoto(uri: string, id: string): Promise<string> {
  const directory = new Directory(Paths.document, "sightings");
  directory.create({ idempotent: true, intermediates: true });
  const extension =
    uri
      .match(/\.(jpe?g|png|heic|webp)(?:\?|$)/i)?.[1]
      .toLowerCase()
      .replace("jpeg", "jpg") ?? "jpg";
  const photo = new File(directory, `${id}.${extension}`);
  await new File(uri).copy(photo);
  return photo.uri;
}
