import { File } from "expo-file-system";

import { withTimeout } from "@/core/async/withTimeout";
import { errorCode } from "@/core/errors/errorCode";
import { isHeifPhoto, stripPhotoLocation } from "@/core/media/stripPhotoLocation";
import { RequestError, requestJson } from "@/core/network/requestJson";
import { isRecord } from "@/core/validation/guards";

function config() {
  const cloudName = process.env.EXPO_PUBLIC_CLOUDINARY_CLOUD_NAME?.trim();
  const preset = process.env.EXPO_PUBLIC_CLOUDINARY_UPLOAD_PRESET?.trim();
  return cloudName && preset ? { cloudName, preset } : null;
}

export function photoUploadAvailable(): boolean {
  return config() !== null;
}

const MIME_BY_EXTENSION: Record<string, string> = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  gif: "image/gif",
  heic: "image/heic",
  heif: "image/heif",
};

function mimeFor(uri: string): string {
  const extension = uri.split(/[?#]/)[0].split(".").pop()?.toLowerCase() ?? "";
  return MIME_BY_EXTENSION[extension] ?? "image/jpeg";
}

export const MAX_PHOTO_BYTES = 10 * 1024 * 1024;

const UPLOAD_TIMEOUT_MS = 60000;

export type PhotoUploadErrorKind = "tooLarge" | "unreadable" | "timeout" | "network" | "rejected";

const MESSAGES: Record<PhotoUploadErrorKind, string> = {
  tooLarge: "That photo is too large to upload. Choose one under 10 MB.",
  unreadable: "Could not read that photo. Choose it again and retry.",
  timeout: "The photo upload timed out. Try again on a better connection.",
  network: "Could not upload the photo. Check your connection and try again.",
  rejected: "Photo upload failed. Try again.",
};

/** A failed upload; `message` is fixed, friendly wording (never Cloudinary's text). */
export class PhotoUploadError extends Error {
  readonly kind: PhotoUploadErrorKind;

  constructor(kind: PhotoUploadErrorKind, message: string = MESSAGES[kind]) {
    super(message);
    this.name = "PhotoUploadError";
    this.kind = kind;
  }
}

function rejectedFor(status: number | undefined): PhotoUploadError {
  if (status === 413) return new PhotoUploadError("tooLarge");
  if (status === 400) {
    return new PhotoUploadError("rejected", "Photo upload was rejected. Try a different photo.");
  }
  if (status === 401 || status === 403) {
    return new PhotoUploadError("rejected", "Photo upload is not set up correctly. Try again later.");
  }
  if (status === 420 || status === 429) {
    return new PhotoUploadError(
      "rejected",
      "Too many photo uploads right now. Wait a moment and try again.",
    );
  }
  if (status !== undefined && status >= 500) {
    return new PhotoUploadError("rejected", "The photo service is having trouble. Try again later.");
  }
  return new PhotoUploadError("rejected");
}

// The one place a failure becomes a PhotoUploadError. Anything unexpected comes
// from reading the photo off the phone.
function toPhotoUploadError(failure: unknown): PhotoUploadError {
  if (failure instanceof PhotoUploadError) return failure;
  if (failure instanceof RequestError) {
    if (failure.kind === "http") return rejectedFor(failure.status);
    return new PhotoUploadError(failure.kind);
  }
  if (errorCode(failure) === "timeout") return new PhotoUploadError("timeout");
  return new PhotoUploadError("unreadable");
}

async function readAsDataUri(uri: string): Promise<string> {
  const file = new File(uri);
  if (file.size > MAX_PHOTO_BYTES) throw new PhotoUploadError("tooLarge");
  if (file.size === 0) throw new PhotoUploadError("unreadable");
  const photo = await file.base64();
  // The journal names every copy ".jpg", so a HEIC is recognised by its content.
  const mime = isHeifPhoto(photo) ? "image/heic" : mimeFor(uri);
  return `data:${mime};base64,${stripPhotoLocation(photo)}`;
}

type UploadOptions = { folder: string; fileSize?: number };

/** Uploads a local photo to Cloudinary and resolves its https URL. Throws PhotoUploadError. */
export async function uploadPhoto(
  localUri: string,
  { folder, fileSize }: UploadOptions,
): Promise<string> {
  const settings = config();
  if (!settings) {
    throw new PhotoUploadError("rejected", "Photo upload is not set up in this build.");
  }
  if (typeof fileSize === "number" && fileSize > MAX_PHOTO_BYTES) {
    throw new PhotoUploadError("tooLarge");
  }

  // One deadline covers reading the file, sending it and reading the reply.
  const deadline = Date.now() + UPLOAD_TIMEOUT_MS;
  try {
    const file = await withTimeout(readAsDataUri(localUri), UPLOAD_TIMEOUT_MS);
    // Sent as JSON with a data URI: React Native file parts in FormData are not
    // supported by the fetch that Expo installs globally, so no file part is used.
    const reply = await requestJson(
      `https://api.cloudinary.com/v1_1/${settings.cloudName}/image/upload`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ file, upload_preset: settings.preset, folder }),
        timeoutMs: Math.max(1, deadline - Date.now()),
      },
    );
    const url = isRecord(reply) ? reply.secure_url : undefined;
    if (typeof url !== "string" || !/^https:\/\//i.test(url)) throw new PhotoUploadError("rejected");
    // Not every phone shows HEIC; Cloudinary serves a JPEG of it under ".jpg".
    return url.replace(/\.(heic|heif)$/i, ".jpg");
  } catch (failure) {
    throw toPhotoUploadError(failure);
  }
}
