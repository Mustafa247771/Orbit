import { Image } from "expo-image";
import { Modal, Text, View } from "react-native";
import {
  GestureDetector,
  GestureHandlerRootView,
} from "react-native-gesture-handler";
import Animated from "react-native-reanimated";
import { SafeAreaView } from "react-native-safe-area-context";

import { Button } from "@/components/ui/Button";
import { IconButton } from "@/components/ui/IconButton";
import { Label } from "@/components/ui/Label";
import { Skeleton } from "@/components/ui/Skeleton";
import { StateMessage } from "@/components/ui/StateMessage";
import { useReduceMotion } from "@/core/preferences";
import { useApodViewerViewModel } from "../viewmodels/useApodViewerViewModel";
import type { ApodEntry } from "../model/Apod";

export type ApodViewerProps = {
  visible: boolean;
  entry: ApodEntry | null;
  onClose: () => void;
};

function ZoomImage({
  uri,
  fallbackUri,
  title,
}: {
  uri: string;
  fallbackUri: string | null;
  title: string;
}) {
  const viewer = useApodViewerViewModel(uri, fallbackUri);

  return (
    <View className="flex-1">
      <View className="flex-1 overflow-hidden" onLayout={viewer.onLayout}>
        {viewer.status !== "error" ? (
          <GestureDetector gesture={viewer.gesture} touchAction="none">
            <Animated.View className="h-full w-full" style={viewer.transform}>
              <Image
                source={{ uri: viewer.source }}
                contentFit="contain"
                transition={0}
                accessibilityLabel={title}
                className="h-full w-full"
                onLoad={viewer.onLoad}
                onError={viewer.onError}
              />
            </Animated.View>
          </GestureDetector>
        ) : (
          <StateMessage
            title="Picture unavailable"
            message="Close the viewer and try again when the image is available."
          />
        )}
        {viewer.status === "loading" ? (
          <View
            pointerEvents="none"
            className="absolute inset-0 items-center justify-center gap-3 bg-space"
            accessibilityRole="progressbar"
            accessibilityLabel="Loading full resolution picture"
          >
            <Skeleton width="75%" height={200} />
            <Label>Loading full resolution</Label>
          </View>
        ) : null}
      </View>
      <View className="gap-2 px-5 py-3">
        <Text className="text-center text-xs text-muted">
          Pinch or double-tap to zoom. Drag to explore.
        </Text>
        <View className="flex-row justify-center gap-3">
          <Button
            label="Zoom in"
            variant="outline"
            tone="cyan"
            disabled={!viewer.enabled}
            onPress={() => viewer.zoom(2.5)}
          />
          <Button
            label="Reset view"
            variant="ghost"
            tone="cyan"
            disabled={!viewer.enabled}
            onPress={() => viewer.zoom(1)}
          />
        </View>
      </View>
    </View>
  );
}

export function ApodViewer({ visible, entry, onClose }: ApodViewerProps) {
  const reduceMotion = useReduceMotion();
  const uri = entry?.kind === "image" ? (entry.hdUrl ?? entry.imageUrl) : null;
  const fallbackUri = entry?.kind === "image" ? entry.imageUrl : null;
  return (
    <Modal
      visible={visible}
      presentationStyle="fullScreen"
      statusBarTranslucent
      animationType={reduceMotion ? "none" : "fade"}
      onRequestClose={onClose}
    >
      <GestureHandlerRootView>
        <SafeAreaView className="flex-1 bg-space" accessibilityViewIsModal>
          <View className="flex-row items-center gap-3 px-5 py-3">
            <Text
              numberOfLines={2}
              accessibilityRole="header"
              className="flex-1 font-display text-lg text-ink"
            >
              {entry?.title ?? "APOD viewer"}
            </Text>
            <IconButton
              icon="close"
              label="Close picture viewer"
              onPress={onClose}
            />
          </View>
          {visible && uri ? (
            <ZoomImage
              key={`${entry?.date}-${uri}`}
              uri={uri}
              fallbackUri={fallbackUri}
              title={entry?.title ?? "NASA discovery"}
            />
          ) : (
            <StateMessage title="No image to expand" />
          )}
        </SafeAreaView>
      </GestureHandlerRootView>
    </Modal>
  );
}
