import { View } from "react-native";

import { Card } from "@/components/ui/Card";
import { FormMessage } from "@/components/ui/FormMessage";
import { OpenSettingsButton } from "@/components/ui/OpenSettingsButton";
import { SectionLabel } from "@/components/ui/SectionLabel";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { SettingRow } from "@/components/ui/SettingRow";
import { Toggle } from "@/components/ui/Toggle";
import {
  LEAD_TIME_SEGMENTS,
  OBSERVATION_MODE_SEGMENTS,
  type NotificationSettings,
  type ObservationMode,
} from "../model/Profile";

const NOTIFICATIONS = [
  {
    key: "launchReminders",
    label: "Launch reminders",
    hint: "Reminders for the next 10 launches, using your reminder lead time.",
  },
  {
    key: "dailyPicture",
    label: "NASA picture each morning",
    hint: "A reminder to view today's space picture at 09:00 local time.",
  },
  {
    key: "badges",
    label: "Badges",
    hint: "A notification when you earn a new badge.",
  },
  {
    key: "communityLikes",
    label: "Likes on my sightings",
    hint: "When someone stars one of your sightings.",
  },
  {
    key: "communityComments",
    label: "Comments on my sightings",
    hint: "When someone comments on one of your sightings.",
  },
  {
    key: "communityFollows",
    label: "New followers",
    hint: "When someone starts following you.",
  },
] as const;

type NotificationsSectionProps = {
  settings: NotificationSettings;
  onToggle: (key: keyof NotificationSettings, value: boolean) => void;
  error: string | null;
  errorBlocked: boolean;
  leadMinutes: number;
  onChangeLeadTime: (minutes: number) => void;
  observationMode: ObservationMode;
  onChangeObservationMode: (mode: ObservationMode) => void;
};

/** One switch per kind of alert, plus the reminder lead time. */
export function NotificationsSection({
  settings,
  onToggle,
  error,
  errorBlocked,
  leadMinutes,
  onChangeLeadTime,
  observationMode,
  onChangeObservationMode,
}: NotificationsSectionProps) {
  return (
    <View className="mx-5 mt-8">
      <SectionLabel title="Notifications" />
      <Card>
        {NOTIFICATIONS.map(({ key, label, hint }) => (
          <SettingRow key={key} label={label} hint={hint}>
            <Toggle
              label={label}
              value={settings[key]}
              onChange={(value) => onToggle(key, value)}
            />
          </SettingRow>
        ))}
        <SettingRow
          label="Observation mode"
          hint="Naked eye: ISS pass reminders only. Telescope: your tracked satellites too."
        />
        <View className="px-4 pb-4">
          <SegmentedControl
            label="Observation mode"
            options={OBSERVATION_MODE_SEGMENTS}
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
            options={LEAD_TIME_SEGMENTS}
            value={String(leadMinutes)}
            onChange={(minutes) => onChangeLeadTime(Number(minutes))}
          />
        </View>
      </Card>
      <FormMessage className="mt-3">{error}</FormMessage>
      <OpenSettingsButton blocked={errorBlocked} className="mt-3" />
    </View>
  );
}
