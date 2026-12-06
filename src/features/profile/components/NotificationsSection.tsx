import { View } from "react-native";

import { Card } from "@/components/ui/Card";
import { FormMessage } from "@/components/ui/FormMessage";
import { OpenSettingsButton } from "@/components/ui/OpenSettingsButton";
import { SectionLabel } from "@/components/ui/SectionLabel";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { SettingRow } from "@/components/ui/SettingRow";
import { Toggle } from "@/components/ui/Toggle";
import type { NotificationRow, ObservationMode } from "../viewmodels/profileViews";

type Options<T extends string> = readonly { value: T; label: string }[];

type NotificationsSectionProps = {
  switches: readonly NotificationRow[];
  onToggle: (key: NotificationRow["key"], value: boolean) => void;
  error: string | null;
  errorBlocked: boolean;
  observationMode: ObservationMode;
  observationModeOptions: Options<ObservationMode>;
  onChangeObservationMode: (mode: ObservationMode) => void;
  leadTime: string;
  leadTimeOptions: Options<string>;
  onChangeLeadTime: (minutes: string) => void;
};

/** One switch per kind of alert, plus the reminder lead time. */
export function NotificationsSection({
  switches,
  onToggle,
  error,
  errorBlocked,
  observationMode,
  observationModeOptions,
  onChangeObservationMode,
  leadTime,
  leadTimeOptions,
  onChangeLeadTime,
}: NotificationsSectionProps) {
  return (
    <View className="mx-5 mt-8">
      <SectionLabel title="Notifications" />
      <Card>
        {switches.map(({ key, label, hint, value }) => (
          <SettingRow key={key} label={label} hint={hint}>
            <Toggle label={label} value={value} onChange={(next) => onToggle(key, next)} />
          </SettingRow>
        ))}
        <SettingRow
          label="Observation mode"
          hint="Naked eye: ISS pass reminders only. Telescope: your tracked satellites too."
        />
        <View className="px-4 pb-4">
          <SegmentedControl
            label="Observation mode"
            options={observationModeOptions}
            value={observationMode}
            onChange={onChangeObservationMode}
          />
        </View>
        <SettingRow
          label="Reminder lead time"
          hint="Minutes before a launch or pass"
          last
        />
        <View className="px-4 pb-4">
          <SegmentedControl
            label="Reminder lead time"
            options={leadTimeOptions}
            value={leadTime}
            onChange={onChangeLeadTime}
          />
        </View>
      </Card>
      <FormMessage className="mt-3">{error}</FormMessage>
      <OpenSettingsButton blocked={errorBlocked} className="mt-3" />
    </View>
  );
}
