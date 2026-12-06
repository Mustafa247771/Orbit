import {
  photoUploadAvailable,
  PhotoUploadError,
  uploadPhoto,
} from "@/core/media/PhotoUploader";
import { listSightings } from "@/features/sightings/model/LocalSightingRepository";
import { communityErrorMessage } from "./communityErrors";
import { createPost } from "./FirestoreCommunityRepository";
import type { AuthorSnapshot, CommunityPost } from "./communityTypes";
import { validatePostDraft } from "./postValidation";
import {
  markPublished,
  rememberUpload,
  unpublishedSightings,
  uploadedPhoto,
} from "./publishLedger";
import { sightingToPostDraft } from "./sightingToPostDraft";

export type SightingPublishResult =
  | { status: "published"; post: CommunityPost }
  | { status: "invalid" }
  | { status: "needsPhotoSettings" }
  | { status: "failed"; message: string };

async function publishOne(
  author: AuthorSnapshot,
  sightingId: string,
  { photoUri, ...draft }: ReturnType<typeof sightingToPostDraft>,
): Promise<SightingPublishResult> {
  if (Object.keys(validatePostDraft(draft)).length) return { status: "invalid" };
  if (photoUri && !photoUploadAvailable()) return { status: "needsPhotoSettings" };
  try {
    let photoUrl: string | null = null;
    if (photoUri) {
      // A retry after a failed post must not upload the same photo again.
      photoUrl = await uploadedPhoto(author.uid, sightingId);
      if (!photoUrl) {
        photoUrl = await uploadPhoto(photoUri, { folder: "orbit/community" });
        await rememberUpload(author.uid, sightingId, photoUrl);
      }
    }
    const post = await createPost(
      author,
      { ...draft, photoUrl },
      sightingId,
    );
    await markPublished(author.uid, sightingId, post.id);
    return { status: "published", post };
  } catch (failure) {
    // Not in the ledger, so the next run retries this sighting.
    return {
      status: "failed",
      message:
        failure instanceof PhotoUploadError
          ? failure.message
          : communityErrorMessage(failure),
    };
  }
}

export async function publishSightings(
  author: AuthorSnapshot,
): Promise<SightingPublishResult[]> {
  const sightings = await unpublishedSightings(
    author.uid,
    await listSightings(author.uid),
  );
  const results: SightingPublishResult[] = [];
  for (const sighting of sightings)
    results.push(await publishOne(author, sighting.id, sightingToPostDraft(sighting)));
  return results;
}

export function publishNotice(results: SightingPublishResult[]): string | null {
  const count = (status: SightingPublishResult["status"]) =>
    results.filter((result) => result.status === status).length;
  const failures = results.flatMap((result) =>
    result.status === "failed" ? [result.message] : [],
  );
  const invalid = count("invalid");
  const notices = [
    ...new Set(failures),
    count("needsPhotoSettings")
      ? "Add your Cloudinary settings to share photo sightings."
      : null,
    invalid
      ? `${invalid} ${invalid === 1 ? "sighting needs" : "sightings need"} a valid object name and caption before sharing.`
      : null,
  ];
  return notices.filter(Boolean).join(" ") || null;
}
