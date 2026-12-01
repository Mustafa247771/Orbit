import { selectionHaptic } from "@/core/preferences";
import { Pressable, Text, View } from "react-native";

import { softBoxTone, type Tone } from "./tones";

type Option<T extends string> = {
  value: T;
  label: string;
};

type SegmentedControlProps<T extends string> = {
  label: string;
  options: readonly Option<T>[];
  value: T;
  onChange: (value: T) => void;
  tone?: Extract<Tone, "accent" | "cyan" | "gold" | "violet">;
};

export function SegmentedControl<T extends string>({
  label,
  options,
  value,
  onChange,
  tone = "accent",
}: SegmentedControlProps<T>) {
  const choose = (next: T) => {
    if (next === value) return;
    selectionHaptic();
    onChange(next);
  };

  return (
    <View
      accessibilityRole="radiogroup"
      accessibilityLabel={label}
      className="flex-row rounded-full border border-line bg-space/60 p-1"
    >
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <Pressable
            key={option.value}
            onPress={() => choose(option.value)}
            accessibilityRole="radio"
            accessibilityState={{ checked: selected }}
            className={`h-10 flex-1 items-center justify-center rounded-full border ${selected ? softBoxTone[tone] : "border-transparent"}`}
          >
            <Text
              className={`text-sm ${selected ? "font-semibold text-ink" : "text-muted"}`}
            >
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
