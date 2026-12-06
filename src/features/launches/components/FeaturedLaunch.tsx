import { Text, View } from "react-native";

import { Countdown } from "@/components/ui/Countdown";
import { HeroImageCard } from "@/components/ui/HeroImageCard";
import { Label } from "@/components/ui/Label";
import { StatRow } from "@/components/ui/StatRow";
import { Tag } from "@/components/ui/Tag";
import type { LaunchView } from "../viewmodels/useLaunchesViewModel";

type FeaturedLaunchProps = {
  launch: LaunchView;
  onPress: () => void;
};

/** The next launch: photo, name, countdown (when the time is known) and target. */
export function FeaturedLaunch({ launch, onPress }: FeaturedLaunchProps) {
  return (
    <HeroImageCard
      imageUrl={launch.imageUrl}
      tag={
        <View className="flex-row gap-2">
          <Tag dot label={launch.status} tone="cyan" />
          {launch.webcastLive ? <Tag dot label="Live webcast" tone="gold" /> : null}
        </View>
      }
      onPress={onPress}
      accessibilityLabel={launch.accessibilityLabel}
    >
      <Label numberOfLines={1}>{launch.eyebrow}</Label>
      <Text
        numberOfLines={3}
        className="font-display text-[22px] leading-[27px] text-ink"
      >
        {launch.name}
      </Text>
      <Text className="text-sm leading-[21px] text-muted">
        {launch.rocketLine}
      </Text>
      <View className="my-3">
        {launch.countdownSeconds === null ? (
          <Text className="text-sm leading-[21px] text-ink">
            {launch.countdownNote}
          </Text>
        ) : (
          <Countdown seconds={launch.countdownSeconds} showDays />
        )}
      </View>
      <View className="border-t border-line pt-2">
        <StatRow
          stats={[
            { label: "Target time", value: launch.target },
            { label: "Mission", value: launch.missionType },
          ]}
        />
      </View>
      {launch.imageCredit ? (
        <Text numberOfLines={1} className="mt-2 text-[11px] text-muted">
          {launch.imageCredit}
        </Text>
      ) : null}
    </HeroImageCard>
  );
}
