import { ScrollView, View } from "react-native";

import { Button } from "@/components/ui/Button";
import { FormMessage } from "@/components/ui/FormMessage";
import { IconButton } from "@/components/ui/IconButton";
import { Label } from "@/components/ui/Label";
import { Sheet } from "@/components/ui/Sheet";
import { TextField } from "@/components/ui/TextField";
import { FIRST_APOD_DATE } from "../model/apodDates";
import { useApodDatePickerViewModel } from "../viewmodels/useApodDatePickerViewModel";
import { DayChip } from "./DayChip";

export type ApodDatePickerSheetProps = {
  visible: boolean;
  selected: string;
  today: string;
  onPick: (date: string) => void;
  onClose: () => void;
};

function DatePickerContent({
  selected,
  today,
  onPick,
  onClose,
}: Omit<ApodDatePickerSheetProps, "visible">) {
  const picker = useApodDatePickerViewModel(selected, today, onPick, onClose);

  return (
    <ScrollView
      className="mt-4 shrink"
      keyboardShouldPersistTaps="handled"
      automaticallyAdjustKeyboardInsets
    >
      <View className="gap-3 pb-5">
        <TextField
          label="Date (YYYY-MM-DD)"
          placeholder="YYYY-MM-DD"
          value={picker.input}
          maxLength={10}
          returnKeyType="go"
          accessibilityHint={
            picker.error ?? "Choose a date from the NASA APOD archive"
          }
          onChangeText={picker.changeInput}
          onSubmitEditing={() => picker.pick(picker.input)}
        />
        <FormMessage>{picker.error}</FormMessage>
        <Button
          label="Explore date"
          tone="cyan"
          onPress={() => picker.pick(picker.input)}
        />
        <View className="mt-3 flex-row items-center gap-2">
          <IconButton
            icon="back"
            label="Previous month"
            disabled={picker.previousDisabled}
            onPress={picker.previousMonth}
          />
          <Label tone="ink" className="flex-1 text-center">
            {picker.title}
          </Label>
          <IconButton
            icon="chevron"
            label="Next month"
            disabled={picker.nextDisabled}
            onPress={picker.nextMonth}
          />
        </View>
        <View
          className="flex-row"
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
        >
          {["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"].map((day) => (
            <Label key={day} className="flex-1 text-center">
              {day}
            </Label>
          ))}
        </View>
        {picker.weeks.map((week, index) => (
          <View key={`${picker.month}-${index}`} className="flex-row">
            {week.map((date, day) => (
              <View key={date ?? `blank-${day}`} className="min-w-0 flex-1">
                {date ? (
                  <DayChip
                    date={date}
                    today={today}
                    selected={date === selected}
                    disabled={date < FIRST_APOD_DATE || date > today}
                    onPress={() => picker.pick(date)}
                  />
                ) : (
                  <View className="h-11" />
                )}
              </View>
            ))}
          </View>
        ))}
        <Label>{`Archive begins ${FIRST_APOD_DATE}`}</Label>
      </View>
    </ScrollView>
  );
}

export function ApodDatePickerSheet({
  visible,
  selected,
  today,
  onPick,
  onClose,
}: ApodDatePickerSheetProps) {
  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      closeLabel="Close date picker"
      eyebrow="NASA archive"
      title="Choose a discovery"
    >
      {visible ? (
        <DatePickerContent
          key={`${selected}-${today}`}
          selected={selected}
          today={today}
          onPick={onPick}
          onClose={onClose}
        />
      ) : null}
    </Sheet>
  );
}
