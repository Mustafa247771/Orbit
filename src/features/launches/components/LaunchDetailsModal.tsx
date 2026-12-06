import { Image } from "expo-image";
import { ScrollView, Text, View } from "react-native";

import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Footnote } from "@/components/ui/Footnote";
import { FormMessage } from "@/components/ui/FormMessage";
import { OpenSettingsButton } from "@/components/ui/OpenSettingsButton";
import { SettingRow } from "@/components/ui/SettingRow";
import { Sheet } from "@/components/ui/Sheet";
import type { LaunchView } from "../viewmodels/useLaunchesViewModel";

type LaunchDetailsModalProps = {
  launch: LaunchView | null;
  onClose: () => void;
  onCalendar: () => void;
  adding: boolean;
  error: string | null;
  errorBlocked: boolean;
};

/** Everything about one launch, with a button that opens the phone calendar. */
export function LaunchDetailsModal({
  launch,
  onClose,
  onCalendar,
  adding,
  error,
  errorBlocked,
}: LaunchDetailsModalProps) {
  if (!launch) return null;

  return (
    <Sheet
      visible
      onClose={onClose}
      closeLabel="Close launch details"
      eyebrow={launch.status}
      title={launch.name}
    >
      <ScrollView contentContainerClassName="gap-4 pb-2 pt-4">
        {launch.imageUrl ? (
          <View>
            <Image
              source={{ uri: launch.imageUrl }}
              contentFit="cover"
              transition={300}
              className="h-44 w-full rounded-2xl"
            />
            {launch.imageCredit ? (
              <Text className="mt-1 text-[11px] text-muted">
                {launch.imageCredit}
              </Text>
            ) : null}
          </View>
        ) : null}
        <Text className="text-sm text-muted">{launch.providerLine}</Text>
        {launch.webcastLive ? (
          <Text className="text-sm text-gold">A live webcast is on now.</Text>
        ) : null}
        <Card>
          <SettingRow label="Target time" hint={launch.target} />
          <SettingRow label="Launch site" hint={launch.siteLine} />
          <SettingRow label="Mission" hint={launch.description} last />
        </Card>
        <View>
          {launch.canAddToCalendar ? (
            <Button
              label="Add to phone calendar"
              tone="cyan"
              loading={adding}
              onPress={onCalendar}
            />
          ) : null}
          <Text className="mt-2 text-center text-xs leading-5 text-muted">
            {launch.calendarNote}
          </Text>
          <FormMessage className="mt-3 text-center">{error}</FormMessage>
          <OpenSettingsButton blocked={errorBlocked} className="mt-2" />
        </View>
        <Footnote>
          Launch schedules may change. Confirm the date before traveling.
        </Footnote>
      </ScrollView>
    </Sheet>
  );
}
