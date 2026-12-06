import { useEffect, useState } from "react";
import { Text, View } from "react-native";
import Animated, { FadeInDown, FadeOutUp } from "react-native-reanimated";

import { Label } from "@/components/ui/Label";
import { useReduceMotion } from "@/viewmodels/useReduceMotion";

const TICKER_MS = 4000;

type NewsTickerProps = {
  headlines: readonly string[];
};

/** Rotates through the headlines, one at a time. */
export function NewsTicker({ headlines }: NewsTickerProps) {
  const reduceMotion = useReduceMotion();
  const [index, setIndex] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => setIndex((value) => value + 1), TICKER_MS);
    return () => clearInterval(timer);
  }, []);

  if (headlines.length === 0) return null;

  return (
    <View className="mx-5 mt-5 h-11 flex-row items-center overflow-hidden rounded-2xl border border-line bg-surface/80">
      <View className="h-full flex-row items-center gap-2 border-r border-line px-3">
        <View className="h-2 w-2 rounded-full bg-accent" />
        <Label tone="accent">Latest</Label>
      </View>
      <View className="h-full flex-1 justify-center">
        <Animated.View
          key={index}
          entering={reduceMotion ? undefined : FadeInDown.duration(300)}
          exiting={reduceMotion ? undefined : FadeOutUp.duration(200)}
          className="absolute inset-x-3"
        >
          <Text numberOfLines={1} className="text-[13px] text-ink">
            {headlines[index % headlines.length]}
          </Text>
        </Animated.View>
      </View>
    </View>
  );
}
