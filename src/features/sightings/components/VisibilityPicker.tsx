import { Text, View } from "react-native";

import { SectionLabel } from "@/components/ui/SectionLabel";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import type { SightingVisibility } from "../viewmodels/useNewSightingViewModel";

type VisibilityPickerProps = {
  value: SightingVisibility;
  options: readonly { value: SightingVisibility; label: string }[];
  hint: string;
  onChange: (value: SightingVisibility) => void;
};

/** Private journal entry or a community post. */
export function VisibilityPicker({
  value,
  options,
  hint,
  onChange,
}: VisibilityPickerProps) {
  return (
    <View className="mx-5 mt-8">
      <SectionLabel title="Visibility" />
      <SegmentedControl
        label="Sighting visibility"
        options={options}
        value={value}
        onChange={onChange}
        tone="cyan"
      />
      <Text className="mt-3 text-[13px] leading-[18px] text-muted">{hint}</Text>
    </View>
  );
}
