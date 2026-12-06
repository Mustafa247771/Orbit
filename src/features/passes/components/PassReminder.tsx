import { View } from "react-native";

import { Card } from "@/components/ui/Card";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { SettingRow } from "@/components/ui/SettingRow";
import { Toggle } from "@/components/ui/Toggle";
import { LEAD_TIME_SEGMENTS } from "@/features/profile/model/Profile";

type PassReminderProps = {
  enabled: boolean;
  leadTime: string;
  subject: string;
  onToggle: (enabled: boolean) => void;
  onLeadTimeChange: (leadTime: string) => void;
};

/** Reminder switch, plus how early to remind once it is on. */
export function PassReminder({
  enabled,
  leadTime,
  subject,
  onToggle,
  onLeadTimeChange,
}: PassReminderProps) {
  return (
    <Card className="mx-5 mt-4">
      <SettingRow
        label="Pass reminder"
        hint={`Alert me before the ${subject} becomes visible`}
        last={!enabled}
      >
        <Toggle label="Pass reminder" value={enabled} onChange={onToggle} />
      </SettingRow>
      {enabled ? (
        <>
          <SettingRow
            label="Reminder lead time"
            hint="Minutes before a visible pass"
            last
          />
          <View className="px-4 pb-4">
            <SegmentedControl
              label="Reminder lead time in minutes"
              options={LEAD_TIME_SEGMENTS}
              value={leadTime}
              onChange={onLeadTimeChange}
              tone="cyan"
            />
          </View>
        </>
      ) : null}
    </Card>
  );
}
