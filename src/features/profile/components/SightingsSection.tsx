import { router } from "expo-router";
import { View } from "react-native";

import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { SectionLabel } from "@/components/ui/SectionLabel";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { SettingRow } from "@/components/ui/SettingRow";

type SightingsSectionProps<T extends string> = {
  visibility: T;
  options: readonly { value: T; label: string }[];
  onChange: (value: T) => void;
};

/** Who sees a new sighting, and the way into the journal. */
export function SightingsSection<T extends string>({
  visibility,
  options,
  onChange,
}: SightingsSectionProps<T>) {
  return (
    <View className="mx-5 mt-8">
      <SectionLabel title="Sightings" />
      <Card>
        <SettingRow
          label="New sightings start as"
          hint="You can change it on each sighting"
          last
        />
        <View className="px-4 pb-4">
          <SegmentedControl
            label="New sightings start as"
            options={options}
            value={visibility}
            onChange={onChange}
            tone="cyan"
          />
        </View>
        <View className="border-t border-line p-2">
          <Button
            label="Open my journal"
            variant="ghost"
            tone="cyan"
            onPress={() => router.push("/sightings")}
          />
        </View>
      </Card>
    </View>
  );
}
