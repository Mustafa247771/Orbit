import { Image } from "expo-image";
import { ScrollView, Text, View } from "react-native";

import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Footnote } from "@/components/ui/Footnote";
import { FormMessage } from "@/components/ui/FormMessage";
import { SettingRow } from "@/components/ui/SettingRow";
import { Sheet } from "@/components/ui/Sheet";
import { formatDateTime } from "@/core/time/format";
import type { Launch } from "../model/Launch";

type LaunchDetailsModalProps = {
  launch: Launch | null;
  onClose: () => void;
  onCalendar: () => void;
  adding: boolean;
  error: string | null;
};

/** Everything about one launch, with a button that opens the phone calendar. */
export function LaunchDetailsModal({
  launch,
  onClose,
  onCalendar,
  adding,
  error,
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
          <Image
            source={{ uri: launch.imageUrl }}
            contentFit="cover"
            transition={300}
            className="h-44 w-full rounded-2xl"
          />
        ) : null}
        <Text className="text-sm text-muted">
          {launch.provider} · {launch.rocket}
        </Text>
        <Card>
          <SettingRow
            label="Target time"
            hint={formatDateTime(Date.parse(launch.net))}
          />
          <SettingRow
            label="Launch site"
            hint={`${launch.pad} · ${launch.location}`}
          />
          <SettingRow label="Mission" hint={launch.description} last />
        </Card>
        <View>
          <Button
            label="Add to phone calendar"
            tone="cyan"
            loading={adding}
            onPress={onCalendar}
          />
          <FormMessage className="mt-3 text-center">{error}</FormMessage>
        </View>
        <Footnote>
          Launch schedules may change. Confirm the date before traveling.
        </Footnote>
      </ScrollView>
    </Sheet>
  );
}
