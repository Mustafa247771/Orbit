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

/** The next launch: photo, name, live countdown and target time. */
export function FeaturedLaunch({ launch, onPress }: FeaturedLaunchProps) {
  return (
    <HeroImageCard
      imageUrl={launch.imageUrl}
      tag={<Tag dot label={launch.status} tone="cyan" />}
      onPress={onPress}
      accessibilityLabel={`Show launch details for ${launch.name}`}
    >
      <Label numberOfLines={1}>Next launch · {launch.provider}</Label>
      <Text
        numberOfLines={3}
        className="font-display text-[22px] leading-[27px] text-ink"
      >
        {launch.name}
      </Text>
      <Text className="text-sm leading-[21px] text-muted">
        {launch.rocket} · {launch.location}
      </Text>
      <View className="my-3">
        <Countdown seconds={launch.secondsLeft} showDays />
      </View>
      <View className="border-t border-line pt-2">
        <StatRow
          stats={[
            { label: "Target time", value: launch.target },
            { label: "Mission", value: launch.missionType },
          ]}
        />
      </View>
    </HeroImageCard>
  );
}
