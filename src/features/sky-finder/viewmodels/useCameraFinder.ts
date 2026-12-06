import { useCameraPermissions } from "expo-camera";
import { useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { useWindowDimensions } from "react-native";
import { screenPosition, type TargetPointing } from "../model/pointing";

export type ArrowTone = "seeking" | "aligned" | "below";

/** `pointing` is null unless the sensors are reliable; `above` is the horizon test. */
export function useCameraFinder(
  pointing: TargetPointing | null,
  above: boolean,
) {
  const [permission, requestPermission] = useCameraPermissions();
  const [open, setOpen] = useState(false);
  const { width, height } = useWindowDimensions();

  // Leaving the screen closes the camera view, which unmounts the preview.
  useFocusEffect(useCallback(() => () => setOpen(false), []));

  const askPermission = () => void requestPermission().catch(() => undefined);

  // Only a target above the horizon can be seen or aligned with. The arrow
  // still points at one below, down through the ground.
  const skyPointing = above ? pointing : null;
  const aligned = skyPointing?.aligned ?? false;
  const tone: ArrowTone = !above ? "below" : aligned ? "aligned" : "seeking";

  return {
    open,
    openCamera: () => {
      setOpen(true);
      if (!permission?.granted) askPermission();
    },
    closeCamera: () => setOpen(false),
    checking: permission === null,
    granted: permission?.granted ?? false,
    blocked: Boolean(
      permission && !permission.granted && !permission.canAskAgain,
    ),
    askPermission,
    arrow: pointing ? { direction: pointing.direction, tone } : null,
    marker: skyPointing
      ? screenPosition(skyPointing.offset, { width, height })
      : null,
    distance: pointing
      ? `${Math.round(pointing.separation)}° away${above ? "" : " · below horizon"}`
      : null,
    aligned,
  };
}

export type CameraFinderState = ReturnType<typeof useCameraFinder>;
