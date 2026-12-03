import { useUtcClock } from "../viewmodels/useUtcClock";
import { useState, type ReactNode } from "react";
import { Text, View } from "react-native";
import Animated, { FadeIn } from "react-native-reanimated";
import { SafeAreaView } from "react-native-safe-area-context";

import { Button } from "@/components/ui/Button";
import { FormMessage } from "@/components/ui/FormMessage";
import { IconButton } from "@/components/ui/IconButton";

type GlobeHeaderProps = {
  menuOpen: boolean;
  reduceMotion: boolean;
  trackedCount: number;
  objectCount: number;
  children?: ReactNode;
  satelliteStatus: string;
  satelliteError: string | null;
  refreshing: boolean;
  onRetry: () => void;
};

export function GlobeHeader({
  menuOpen,
  reduceMotion,
  trackedCount,
  objectCount,
  children,
  satelliteStatus,
  satelliteError,
  refreshing,
  onRetry,
}: GlobeHeaderProps) {
  const time = useUtcClock();
  const title = menuOpen ? "Star chart" : "Earth";
  const [dismissed, setDismissed] = useState<string | null>(null);
  // A new message, or none, makes the card eligible again.
  if (dismissed !== null && dismissed !== satelliteError) setDismissed(null);
  const showError = satelliteError !== null && satelliteError !== dismissed;

  return (
    <SafeAreaView
      edges={["top"]}
      pointerEvents="box-none"
      className="absolute inset-x-0 top-0"
    >
      <Animated.View
        key={title}
        entering={reduceMotion ? undefined : FadeIn.duration(300)}
        pointerEvents="box-none"
      >
        <View className="px-5 pt-2" pointerEvents="box-none">
          <View pointerEvents="none">
            <View className="flex-row items-baseline justify-between">
              <Text className="font-display text-[34px] text-ink">{title}</Text>
              <Text className="text-[15px] text-muted">{time} UTC</Text>
            </View>

            <Text className="mt-0.5 text-[15px] text-muted">
              {menuOpen
                ? "Each star opens a screen"
                : `${objectCount} objects shown · ${trackedCount} tracked`}
            </Text>

            {!menuOpen && (
              <Text className="mt-1 text-xs text-muted">{satelliteStatus}</Text>
            )}
          </View>

          {!menuOpen && children}

          {!menuOpen && showError && (
            <View className="mt-2 flex-row items-start rounded-2xl border border-gold/30 bg-space/90 pl-3">
              <View className="flex-1 py-2">
                <FormMessage tone="gold" size="xs">
                  {satelliteError}
                </FormMessage>
                <Button
                  label="Try again"
                  variant="ghost"
                  tone="cyan"
                  loading={refreshing}
                  onPress={onRetry}
                />
              </View>
              <IconButton
                bare
                icon="close"
                label="Dismiss"
                onPress={() => setDismissed(satelliteError)}
              />
            </View>
          )}
        </View>
      </Animated.View>
    </SafeAreaView>
  );
}
