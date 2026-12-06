import { CameraView } from "expo-camera";
import { Modal, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { IconButton } from "@/components/ui/IconButton";
import { OpenSettingsButton } from "@/components/ui/OpenSettingsButton";
import { StateMessage } from "@/components/ui/StateMessage";
import { useReduceMotion } from "@/viewmodels/useReduceMotion";
import type { CameraFinderState } from "../viewmodels/useCameraFinder";
import { CameraArrow3D } from "./CameraArrow3D";

const MARKER_RADIUS = 32;

type CameraFinderProps = {
  camera: CameraFinderState;
  targetName: string;
  guidance: string;
};

/** Full-screen back camera with the way to the target drawn over it. */
export function CameraFinder({
  camera,
  targetName,
  guidance,
}: CameraFinderProps) {
  const insets = useSafeAreaInsets();
  const reduceMotion = useReduceMotion();

  return (
    <Modal
      visible={camera.open}
      presentationStyle="fullScreen"
      statusBarTranslucent
      navigationBarTranslucent
      animationType={reduceMotion ? "none" : "fade"}
      onRequestClose={camera.closeCamera}
    >
      <View className="flex-1 bg-space" accessibilityViewIsModal>
        {camera.open && camera.granted ? (
          <>
            {/* CameraView takes no children: overlays are its siblings. */}
            {/* A style, not className: registering it with NativeWind would load
                the camera module at app startup. */}
            <CameraView style={StyleSheet.absoluteFill} facing="back" />

            {camera.arrow ? <CameraArrow3D arrow={camera.arrow} /> : null}

            <View
              pointerEvents="none"
              className="absolute inset-0 items-center justify-center"
            >
              <View
                className={`h-10 w-10 items-center justify-center rounded-full border-2 ${camera.aligned ? "border-accent" : "border-cyan"}`}
              >
                <View
                  className={`h-1.5 w-1.5 rounded-full ${camera.aligned ? "bg-accent" : "bg-cyan"}`}
                />
              </View>
            </View>

            {camera.marker ? (
              <View
                pointerEvents="none"
                className="absolute h-16 w-16 rounded-full border-4 border-gold"
                style={{
                  left: camera.marker.x - MARKER_RADIUS,
                  top: camera.marker.y - MARKER_RADIUS,
                }}
              />
            ) : null}
          </>
        ) : (
          <View className="flex-1 justify-center">
            {camera.checking ? (
              <StateMessage loading title="Opening camera" />
            ) : (
              <>
                <StateMessage
                  title="Camera access needed"
                  message="Orbit needs the camera to show the sky behind the arrow."
                  onRetry={camera.askPermission}
                />
                <OpenSettingsButton
                  blocked={camera.blocked}
                  className="mx-5 mt-3"
                />
              </>
            )}
          </View>
        )}

        <View
          className="absolute inset-x-0 top-0 flex-row items-center gap-3 px-5"
          style={{ paddingTop: insets.top + 12 }}
        >
          <View className="flex-1 rounded-2xl bg-space/80 px-4 py-2.5">
            <Text
              numberOfLines={1}
              accessibilityRole="header"
              className="font-display text-lg text-ink"
            >
              {targetName}
            </Text>
          </View>
          <IconButton
            icon="close"
            label="Close camera"
            onPress={camera.closeCamera}
          />
        </View>

        <View
          pointerEvents="none"
          className="absolute inset-x-0 bottom-0 items-center gap-2 px-5"
          style={{ paddingBottom: insets.bottom + 16 }}
        >
          {camera.distance ? (
            <Text className="rounded-full bg-space/80 px-3 py-1 font-mono text-xs text-ink">
              {camera.distance}
            </Text>
          ) : null}
          <View className="rounded-2xl bg-space/80 px-4 py-3">
            <Text
              accessibilityLiveRegion="polite"
              className={`text-center text-[15px] font-semibold ${camera.aligned ? "text-accent" : "text-cyan"}`}
            >
              {guidance}
            </Text>
          </View>
        </View>
      </View>
    </Modal>
  );
}
