import { TextInput, View } from "react-native";

import { Card } from "@/components/ui/Card";
import { FormMessage } from "@/components/ui/FormMessage";
import { Label } from "@/components/ui/Label";
import { SectionLabel } from "@/components/ui/SectionLabel";
import colors from "@/theme/colors";

type CaptionFieldProps = {
  value: string;
  counter: string;
  maxLength: number;
  onChange: (value: string) => void;
  error: string | null;
};

/** What the observer noticed. */
export function CaptionField({
  value,
  counter,
  maxLength,
  onChange,
  error,
}: CaptionFieldProps) {
  return (
    <View className="mx-5 mt-8">
      <SectionLabel title="Your observation" />
      <Card className="p-4">
        <TextInput
          accessibilityLabel="Observation caption"
          multiline
          maxLength={maxLength}
          value={value}
          onChangeText={onChange}
          placeholder="What did you notice?"
          placeholderTextColor={colors.muted}
          textAlignVertical="top"
          className="min-h-[96px] text-[15px] leading-[22px] text-ink"
        />
        <Label className="mt-2 text-right">{counter}</Label>
        <FormMessage className="mt-2">{error}</FormMessage>
      </Card>
    </View>
  );
}
