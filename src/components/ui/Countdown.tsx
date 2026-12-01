import { Text, View } from "react-native";

import { pad2, splitDuration } from "@/core/time/format";

import { Label } from "./Label";

type CountdownProps = {
  seconds: number;
  /** Show a days unit; otherwise hours keep counting past 24. */
  showDays?: boolean;
};

/** Big ticking digits: DD : HH : MM : SS. */
export function Countdown({ seconds, showDays = false }: CountdownProps) {
  const time = splitDuration(seconds);
  const units = [
    ...(showDays ? [{ label: "Days", value: time.days }] : []),
    { label: "Hrs", value: showDays ? time.hours : time.days * 24 + time.hours },
    { label: "Min", value: time.minutes },
    { label: "Sec", value: time.seconds },
  ];

  return (
    <View
      accessible
      accessibilityLabel={units
        .map((unit) => `${unit.value} ${unit.label}`)
        .join(", ")}
      className="flex-row items-start justify-center"
    >
      {units.map((unit, index) => (
        <View key={unit.label} className="flex-row items-start">
          {index > 0 ? (
            <Text className="font-mono text-[26px] leading-[34px] text-cyan">
              :
            </Text>
          ) : null}
          <View className="min-w-[56px] items-center gap-1">
            <Text className="font-mono text-[28px] leading-[34px] text-ink">
              {pad2(unit.value)}
            </Text>
            <Label>{unit.label}</Label>
          </View>
        </View>
      ))}
    </View>
  );
}
