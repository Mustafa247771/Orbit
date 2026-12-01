import { useCallback, useRef, useState } from "react";
import { Alert } from "react-native";

import { useBlockableError } from "@/core/errors/useBlockableError";
import { useAuthSession } from "@/features/auth/viewmodels/AuthProvider";
import { photoUploadAvailable, uploadPhoto } from "@/core/media/PhotoUploader";
import { pickPhoto, PhotoPermissionError, type PhotoSource } from "@/core/media/pickPhoto";
import { useAccountProfile } from "./ProfileProvider";

const PICKER_OPTIONS = { allowsEditing: true, aspect: [1, 1] as [number, number], exif: false, quality: 0.7 };

const PHOTO_FAILED = "We could not update your photo. Please try again.";
const UPLOAD_UNAVAILABLE =
  "Profile photos are not set up in this build, so your current photo was kept.";
const AVATAR_FOLDER = "orbit/avatars";

export function useAvatarViewModel() {
  const { user } = useAuthSession();
  const { profile, setPhotoUri } = useAccountProfile();
  const [busy, setBusy] = useState(false);
  const { message: error, blocked: errorBlocked, show: setError } = useBlockableError();
  const running = useRef(false);

  const photoUri = profile?.photoUri ?? null;

  const run = useCallback(async (task: () => Promise<void>) => {
    if (running.current) return;
    running.current = true;
    setBusy(true);
    setError(null);
    try {
      await task();
    } catch (failure) {
      if (failure instanceof PhotoPermissionError) setError(failure.message, failure.blocked);
      else setError(PHOTO_FAILED);
    } finally {
      running.current = false;
      setBusy(false);
    }
  }, [setError]);

  const pick = useCallback(
    (source: PhotoSource) =>
      run(async () => {
        const asset = await pickPhoto(source, PICKER_OPTIONS);
        if (!asset || !user) return;

        if (!photoUploadAvailable()) {
          setError(UPLOAD_UNAVAILABLE);
          return;
        }

        // The photo is hosted online, so the https link follows the account to
        // every device. The old photo is kept if the upload or the save fails.
        let hosted: string;
        try {
          hosted = await uploadPhoto(asset.uri, {
            folder: AVATAR_FOLDER,
            fileSize: asset.fileSize,
          });
        } catch (failure) {
          setError(
            failure instanceof Error && failure.message ? failure.message : PHOTO_FAILED,
          );
          return;
        }

        if (!(await setPhotoUri(hosted))) setError(PHOTO_FAILED);
      }),
    [run, setError, setPhotoUri, user],
  );

  const remove = useCallback(
    () =>
      run(async () => {
        if (!(await setPhotoUri(null))) setError(PHOTO_FAILED);
      }),
    [run, setError, setPhotoUri],
  );

  const changePhoto = useCallback(() => {
    Alert.alert("Profile photo", undefined, [
      { text: "Take photo", onPress: () => void pick("camera") },
      { text: "Choose from library", onPress: () => void pick("library") },
      ...(photoUri
        ? [
            {
              text: "Remove photo",
              style: "destructive" as const,
              onPress: () => void remove(),
            },
          ]
        : []),
      { text: "Cancel", style: "cancel" as const },
    ]);
  }, [photoUri, pick, remove]);

  return { photoUri, busy, error, errorBlocked, changePhoto };
}
