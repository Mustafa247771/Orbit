import { useState } from "react";
import type { LayoutChangeEvent } from "react-native";
import {
  usePanGesture,
  usePinchGesture,
  useSimultaneousGestures,
  useTapGesture,
} from "react-native-gesture-handler";
import {
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { useReduceMotion } from "@/viewmodels/useReduceMotion";

export function useApodViewerViewModel(
  uri: string,
  fallbackUri: string | null,
) {
  const [source, setSource] = useState(uri);
  const reduceMotion = useReduceMotion();
  const [status, setStatus] = useState<"loading" | "ready" | "error">(
    "loading",
  );
  const scale = useSharedValue(1);
  const startScale = useSharedValue(1);
  const x = useSharedValue(0);
  const y = useSharedValue(0);
  const startX = useSharedValue(0);
  const startY = useSharedValue(0);
  const width = useSharedValue(0);
  const height = useSharedValue(0);
  const enabled = status === "ready";

  const pinch = usePinchGesture({
    enabled,
    onActivate: () => {
      "worklet";
      cancelAnimation(scale);
      cancelAnimation(x);
      cancelAnimation(y);
      startScale.set(scale.get());
    },
    onUpdate: (event) => {
      "worklet";
      const next = Math.max(1, Math.min(4, startScale.get() * event.scale));
      scale.set(next);
      const maxX = (width.get() * (next - 1)) / 2;
      const maxY = (height.get() * (next - 1)) / 2;
      x.set(Math.max(-maxX, Math.min(maxX, x.get())));
      y.set(Math.max(-maxY, Math.min(maxY, y.get())));
    },
  });
  const pan = usePanGesture({
    enabled,
    maxPointers: 1,
    onActivate: () => {
      "worklet";
      cancelAnimation(x);
      cancelAnimation(y);
      startX.set(x.get());
      startY.set(y.get());
    },
    onUpdate: (event) => {
      "worklet";
      const maxX = (width.get() * (scale.get() - 1)) / 2;
      const maxY = (height.get() * (scale.get() - 1)) / 2;
      x.set(Math.max(-maxX, Math.min(maxX, startX.get() + event.translationX)));
      y.set(Math.max(-maxY, Math.min(maxY, startY.get() + event.translationY)));
    },
  });
  const doubleTap = useTapGesture({
    enabled,
    numberOfTaps: 2,
    onActivate: () => {
      "worklet";
      const next = scale.get() > 1 ? 1 : 2.5;
      scale.set(reduceMotion ? next : withTiming(next, { duration: 180 }));
      x.set(0);
      y.set(0);
    },
  });
  const gesture = useSimultaneousGestures(pinch, pan, doubleTap);
  const transform = useAnimatedStyle(() => ({
    transform: [
      { translateX: x.get() },
      { translateY: y.get() },
      { scale: scale.get() },
    ],
  }));
  const zoom = (next: number) => {
    cancelAnimation(scale);
    scale.set(reduceMotion ? next : withTiming(next, { duration: 180 }));
    x.set(0);
    y.set(0);
  };

  return {
    source,
    status,
    enabled,
    gesture,
    transform,
    zoom,
    onLayout: ({ nativeEvent: { layout } }: LayoutChangeEvent) => {
      width.set(layout.width);
      height.set(layout.height);
      x.set(0);
      y.set(0);
    },
    onLoad: () => setStatus("ready"),
    onError: () => {
      if (fallbackUri && source !== fallbackUri) setSource(fallbackUri);
      else setStatus("error");
    },
  };
}
