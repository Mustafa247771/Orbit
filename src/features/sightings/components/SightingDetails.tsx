import { ActivityIndicator, Pressable, View } from "react-native";

import { Card } from "@/components/ui/Card";
import { Icon } from "@/components/ui/Icon";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { SectionLabel } from "@/components/ui/SectionLabel";
import { SettingRow } from "@/components/ui/SettingRow";
import colors from "@/theme/colors";
import { SIGHTING_OBJECTS, type SightingLocation } from "../model/Sighting";

type SightingDetailsProps = {
  objectId: string;
  observedLabel: string;
  location: SightingLocation | null;
  locating: boolean;
  disabled: boolean;
  onUseLocation: () => void;
  onChooseObject: (value: string) => void;
};

/** What was seen, when, and from where. */
export function SightingDetails({
  objectId,
  observedLabel,
  location,
  locating,
  disabled,
  onUseLocation,
  onChooseObject,
}: SightingDetailsProps) {
  return (
    <View className="mx-5 mt-8">
      <SectionLabel title="Details" />
      <Card>
        <View className="gap-3 border-b border-line p-4">
          <SegmentedControl
            label="Observed object"
            options={SIGHTING_OBJECTS}
            value={objectId}
            onChange={onChooseObject}
            tone="cyan"
          />
        </View>
        <SettingRow label={observedLabel} hint="Observed" monoHint />
        <Pressable
          onPress={onUseLocation}
          disabled={disabled}
          accessibilityRole="button"
          accessibilityLabel="Attach current location"
          className="active:opacity-60"
        >
          <SettingRow
            label={location?.cityLabel ?? "Use current location"}
            hint={
              location
                ? "Precise coordinates stay private"
                : "Tap to attach GPS coordinates"
            }
            last
          >
            {locating ? (
              <ActivityIndicator color={colors.cyan} />
            ) : (
              <Icon name="location" color={colors.cyan} />
            )}
          </SettingRow>
        </Pressable>
      </Card>
    </View>
  );
}
