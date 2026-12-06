import { useState } from "react";

import { useBlockableError } from "@/viewmodels/useBlockableError";
import { placeLabel } from "@/core/location/location";
import {
  PhotoUploadError,
  photoUploadAvailable,
  uploadPhoto,
} from "@/core/media/PhotoUploader";
import type { SavedLocation } from "@/features/profile/model/Profile";
import { communityErrorMessage } from "../model/communityErrors";
import type { AuthorSnapshot, CommunityPost, PostDraft } from "../model/communityTypes";
import { createPost } from "../model/FirestoreCommunityRepository";
import { publicCity } from "../model/publicLocation";
import {
  canPostAgain,
  CAPTION_MAX,
  POST_COOLDOWN_MS,
  validatePostDraft,
  type PostErrors,
} from "../model/postValidation";
import { counterView } from "./communityViews";
import { usePhotoPicker } from "./usePhotoPicker";

const lastPosts = new Map<string, number>();

// The id and uploaded photo outlive a failed attempt, so a retry neither
// duplicates the post nor uploads the picture again.
const newSession = () => ({
  id: `${Date.now()}-${Math.random().toString(36).slice(2, 12)}`,
  photoUrl: null as string | null,
});

export function useCompose(
  author: AuthorSnapshot | null,
  location: SavedLocation | null,
  onCreated: (post: CommunityPost) => void,
) {
  const [visible, setVisible] = useState(false);
  const [caption, setCaption] = useState("");
  const [objectName, setObjectName] = useState("");
  const [errors, setErrors] = useState<PostErrors>({});
  const { message: error, blocked: errorBlocked, show: setError } = useBlockableError();
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [session, setSession] = useState(newSession);
  const picker = usePhotoPicker(setError, () =>
    setSession((current) => ({ ...current, photoUrl: null })),
  );
  const photosAvailable = photoUploadAvailable();
  const working = busy || picker.picking;

  const reset = () => {
    setSession(newSession());
    setVisible(false);
    setCaption("");
    setObjectName("");
    setErrors({});
    setError(null);
    picker.clear();
  };

  const submit = async () => {
    if (working) return;
    const draft: PostDraft = {
      caption: caption.trim(),
      objectName: objectName.trim(),
      ...(location ? { latitude: location.latitude, longitude: location.longitude } : {}),
    };
    const nextErrors = validatePostDraft(draft);
    setErrors(nextErrors);
    setError(null);
    if (Object.keys(nextErrors).length) return;
    if (!author) {
      setError("Sign in to share a sighting.");
      return;
    }
    const last = lastPosts.get(author.uid) ?? null;
    if (!canPostAgain(last, Date.now())) {
      const seconds = Math.ceil((POST_COOLDOWN_MS - (Date.now() - (last ?? 0))) / 1000);
      setError(`Wait ${seconds} seconds before sharing another post.`);
      return;
    }
    const { asset } = picker;
    if (asset && !photosAvailable) {
      setError("Add your Cloudinary settings to share photos.");
      return;
    }
    setBusy(true);
    try {
      let photoUrl = session.photoUrl;
      if (asset && !photoUrl) {
        photoUrl = await uploadPhoto(asset.uri, {
          folder: "orbit/community",
          fileSize: asset.fileSize,
        });
        setSession((current) => ({ ...current, photoUrl }));
      }
      // A saved location's name can be a full street address, so the city is looked up instead.
      const city = location ? publicCity(await placeLabel(location)) : null;
      const post = await createPost(
        author,
        { ...draft, ...(city ? { city } : {}), photoUrl },
        session.id,
      );
      lastPosts.set(author.uid, Date.now());
      onCreated(post);
      reset();
      setNotice("Sighting shared with the community.");
    } catch (failure) {
      setError(
        failure instanceof PhotoUploadError
          ? failure.message
          : communityErrorMessage(failure),
      );
    } finally {
      setBusy(false);
    }
  };

  return {
    visible,
    open: () => {
      if (working) return;
      setError(null);
      setErrors({});
      setNotice(null);
      setVisible(true);
    },
    close: () => {
      if (!working) reset();
    },
    caption,
    captionCounter: counterView(caption, CAPTION_MAX),
    locationNotice: location
      ? "Your post shows the city of your default location and an approximate position (about 11 km), never your exact spot."
      : null,
    objectName,
    photoUri: picker.asset?.uri ?? null,
    errors,
    error,
    errorBlocked,
    notice,
    busy,
    picking: picker.picking,
    photosAvailable,
    setCaption: (value: string) => {
      setCaption(value);
      setErrors((current) => ({ ...current, caption: undefined }));
    },
    setObjectName: (value: string) => {
      setObjectName(value);
      setErrors((current) => ({ ...current, objectName: undefined }));
    },
    removePhoto: () => {
      if (busy) return;
      picker.clear();
      setSession((current) => ({ ...current, photoUrl: null }));
    },
    takePhoto: () => {
      if (photosAvailable && !busy) void picker.pick(true);
    },
    choosePhoto: () => {
      if (photosAvailable && !busy) void picker.pick(false);
    },
    submit: () => void submit(),
  };
}
