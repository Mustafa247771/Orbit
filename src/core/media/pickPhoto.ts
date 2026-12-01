import * as ImagePicker from "expo-image-picker";

export type PhotoSource = "camera" | "library";

/** Camera access was refused; `message` is user-facing. */
export class PhotoPermissionError extends Error {
  /** The system will not ask again: only the Settings app can grant access. */
  readonly blocked: boolean;

  constructor(blocked = false) {
    super("Allow camera access in your phone settings to take a photo.");
    this.name = "PhotoPermissionError";
    this.blocked = blocked;
  }
}

const DEFAULT_OPTIONS: ImagePicker.ImagePickerOptions = { mediaTypes: ["images"], quality: 0.8 };

/**
 * Opens the camera (after asking for its permission) or the photo library
 * (the system picker needs no permission). Resolves the first picked photo,
 * or null when the user cancels. Throws PhotoPermissionError when the camera
 * is refused.
 */
export async function pickPhoto(
  source: PhotoSource,
  options: ImagePicker.ImagePickerOptions = {},
): Promise<ImagePicker.ImagePickerAsset | null> {
  const settings = { ...DEFAULT_OPTIONS, ...options };

  if (source === "camera") {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) throw new PhotoPermissionError(!permission.canAskAgain);
  }

  const result =
    source === "camera"
      ? await ImagePicker.launchCameraAsync(settings)
      : await ImagePicker.launchImageLibraryAsync(settings);

  return result.canceled ? null : (result.assets[0] ?? null);
}
