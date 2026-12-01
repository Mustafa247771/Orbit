import { TextInput, View } from "react-native";

import { Card } from "@/components/ui/Card";
import { FormMessage } from "@/components/ui/FormMessage";
import { Label } from "@/components/ui/Label";
import { SectionLabel } from "@/components/ui/SectionLabel";
import colors from "@/theme/colors";
import { CAPTION_MAX } from "@/features/community/model/postValidation";

type CaptionFieldProps = {
  value: string;
  onChange: (value: string) => void;
  error: string | null;
};

/** What the observer noticed, up to 500 characters. */
export function CaptionField({ value, onChange, error }: CaptionFieldProps) {
  return (
    <View className="mx-5 mt-8">
      <SectionLabel title="Your observation" />
      <Card className="p-4">
        <TextInput
          accessibilityLabel="Observation caption"
          multiline
          maxLength={CAPTION_MAX}
          value={value}
          onChangeText={onChange}
          placeholder="What did you notice?"
          placeholderTextColor={colors.muted}
          textAlignVertical="top"
          className="min-h-[96px] text-[15px] leading-[22px] text-ink"
        />
        <Label className="mt-2 text-right">
          {value.length}/{CAPTION_MAX}
        </Label>
        <FormMessage className="mt-2">{error}</FormMessage>
      </Card>
    </View>
  );
}
