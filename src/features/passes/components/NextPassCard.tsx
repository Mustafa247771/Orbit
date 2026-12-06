import { Pressable, Text, View } from "react-native";

import { Card } from "@/components/ui/Card";
import { Countdown } from "@/components/ui/Countdown";
import { Label } from "@/components/ui/Label";
import { StatRow } from "@/components/ui/StatRow";
import { Tag } from "@/components/ui/Tag";
import type { NextPass } from "../model/Pass";

type NextPassCardProps = {
  pass: NextPass;
  name: string;
  secondsLeft: number;
  onPress: () => void;
};

/** Tonight's pass: time, path, countdown and viewing conditions. */
export function NextPassCard({
  pass,
  name,
  secondsLeft,
  onPress,
}: NextPassCardProps) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel="Show next pass details"
    >
      <Card className="mx-5 mt-5 gap-5 p-5">
        <View className="flex-row items-center justify-between">
          <Tag
            dot
            label={pass.quality}
            tone={pass.quality === "Good" ? "accent" : "gold"}
          />
          <Label>Predicted</Label>
        </View>

        <View className="gap-1">
          <Label>
            {`Next ${pass.quality === "Good" ? "visible" : "predicted"} ${name} pass`}
          </Label>
          <Text className="font-display text-[52px] leading-[58px] tracking-[-2px] text-ink">
            {pass.time}
          </Text>
          <Text className="text-[15px] text-muted">{pass.when}</Text>
        </View>

        <View className="items-center gap-3 rounded-2xl border border-line bg-space/50 py-4">
          <Label>Begins in</Label>
          <Countdown seconds={secondsLeft} showDays={secondsLeft >= 86400} />
        </View>

        <StatRow
          stats={[
            { label: "Duration", value: pass.visible },
            { label: "Max elev.", value: pass.maxElevation },
            { label: "Clouds", value: pass.clouds },
          ]}
        />
      </Card>
    </Pressable>
  );
}
