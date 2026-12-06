import { View } from "react-native";

import { IconButton } from "@/components/ui/IconButton";
import { Label } from "@/components/ui/Label";
import type { DayView } from "../viewmodels/apodViews";
import { DayChip } from "./DayChip";

export type WeekStripProps = {
  days: readonly DayView[];
  monthTitle: string;
  previousDisabled: boolean;
  nextDisabled: boolean;
  onSelect: (date: string) => void;
  onOpenPicker: () => void;
  onPrev: () => void;
  onNext: () => void;
};

export function WeekStrip({
  days,
  monthTitle,
  previousDisabled,
  nextDisabled,
  onSelect,
  onOpenPicker,
  onPrev,
  onNext,
}: WeekStripProps) {
  return (
    <View className="mx-5 mt-5 gap-3">
      <View className="flex-row items-center gap-2">
        <IconButton
          icon="back"
          label="Previous day"
          disabled={previousDisabled}
          onPress={onPrev}
        />
        <Label tone="ink" className="flex-1 text-center">
          {monthTitle}
        </Label>
        <IconButton
          icon="chevron"
          label="Next day"
          disabled={nextDisabled}
          onPress={onNext}
        />
        <IconButton
          icon="calendar"
          label="Choose an APOD date"
          onPress={onOpenPicker}
        />
      </View>
      <View className="flex-row gap-1">
        {days.map((day) => (
          <View key={day.date} className="min-w-0 flex-1">
            <DayChip day={day} onPress={() => onSelect(day.date)} />
          </View>
        ))}
      </View>
    </View>
  );
}
