import { View } from "react-native";
import Animated, { FadeInDown, FadeOutDown } from "react-native-reanimated";
import { SafeAreaView } from "react-native-safe-area-context";

import { Label } from "@/components/ui/Label";
import { Button } from "@/components/ui/Button";
import { FormMessage } from "@/components/ui/FormMessage";
import { IconButton } from "@/components/ui/IconButton";
import { ScrambleText } from "@/components/ui/ScrambleText";
import { Stat } from "@/components/ui/Stat";

import type {
  SatelliteDetailsView,
  SatelliteFamily,
} from "../viewmodels/useEarthViewModel";

const FAMILY_LABELS: Record<SatelliteFamily, string> = {
  iss: "Space station",
  starlink: "Starlink",
  generic: "Satellite",
};

type SatelliteDetailsSheetProps = {
  details: SatelliteDetailsView;
  reduceMotion: boolean;
  family: SatelliteFamily;
  onClose: () => void;
  objectLabel?: string;
  tracked: boolean;
  saving: boolean;
  trackingError: string | null;
  onToggleTracking: () => void;
};

export function SatelliteDetailsSheet({
  details,
  reduceMotion,
  family,
  onClose,
  objectLabel,
  tracked,
  saving,
  trackingError,
  onToggleTracking,
}: SatelliteDetailsSheetProps) {
  const stats = [
    { label: "Altitude", value: details.altitude },
    { label: "Speed", value: details.speed },
    { label: "Latitude", value: details.latitude },
    { label: "Longitude", value: details.longitude },
    { label: "Orbit period", value: details.period },
  ];

  return (
    <Animated.View
      entering={reduceMotion ? undefined : FadeInDown.duration(400)}
      exiting={reduceMotion ? undefined : FadeOutDown.duration(250)}
      className="absolute inset-x-4 bottom-0"
    >
      <SafeAreaView edges={["bottom"]} className="pb-4">
        <View className="rounded-3xl border border-line bg-surface/90 p-5">
          <View className="flex-row items-start justify-between">
            <View className="flex-1">
              <View className="flex-row items-center gap-2">
                <View className="h-1.5 w-1.5 rounded-full bg-accent" />
                <Label tone="accent">Locked on</Label>
              </View>

              <ScrambleText
                text={details.name.toUpperCase()}
                className="mt-2 text-2xl font-light tracking-[4px] text-ink"
              />

              <Label className="mt-1">
                NORAD {details.noradId} · {objectLabel ?? FAMILY_LABELS[family]}
              </Label>
            </View>

            <IconButton icon="close" label="Close details" onPress={onClose} />
          </View>

          <View className="my-4 h-px bg-line" />

          <View className="flex-row flex-wrap">
            {stats.map((stat, i) => (
              <Animated.View
                key={stat.label}
                entering={
                  reduceMotion
                    ? undefined
                    : FadeInDown.delay(250 + i * 70).duration(350)
                }
                className="w-1/2"
              >
                <Stat label={stat.label} value={stat.value} />
              </Animated.View>
            ))}
          </View>

          <Button
            label={tracked ? "Remove from tracked" : "Add to tracked"}
            icon={tracked ? "bookmarkFilled" : "bookmark"}
            variant="outline"
            loading={saving}
            onPress={onToggleTracking}
            className="mt-4"
          />

          <FormMessage size="xs" className="mt-2">
            {trackingError}
          </FormMessage>
        </View>
      </SafeAreaView>
    </Animated.View>
  );
}
