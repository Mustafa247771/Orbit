import { pickPhoto, PhotoPermissionError } from "@/core/media/pickPhoto";
import { MAX_PHOTO_BYTES } from "@/core/media/PhotoUploader";
import type * as ImagePicker from "expo-image-picker";
import { useState } from "react";

import { communityErrorMessage } from "../model/communityErrors";

export function usePhotoPicker(
  setError: (message: string | null, blocked?: boolean) => void,
  onPicked: () => void,
) {
  const [asset, setAsset] = useState<ImagePicker.ImagePickerAsset | null>(null);
  const [picking, setPicking] = useState(false);
  const pick = async (camera: boolean) => {
    if (picking) return;
    setPicking(true);
    setError(null);
    try {
      const picked = await pickPhoto(camera ? "camera" : "library");
      if (!picked) return;
      if (picked.fileSize !== undefined && picked.fileSize > MAX_PHOTO_BYTES) {
        setError("That photo is too large to upload. Choose a smaller one.");
        return;
      }
      setAsset(picked);
      onPicked();
    } catch (failure) {
      if (failure instanceof PhotoPermissionError) {
        setError(failure.message, failure.blocked);
      } else {
        setError(communityErrorMessage(failure));
      }
    } finally {
      setPicking(false);
    }
  };
  return { asset, picking, clear: () => setAsset(null), pick };
}
