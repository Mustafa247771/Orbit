import { Image } from "expo-image";
import { Alert, Text, View } from "react-native";

import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Footnote } from "@/components/ui/Footnote";
import { FormMessage } from "@/components/ui/FormMessage";
import { Label } from "@/components/ui/Label";
import { ScreenHeader } from "@/components/ui/ScreenHeader";
import { StarryScreen } from "@/components/ui/StarryScreen";
import { StateMessage } from "@/components/ui/StateMessage";
import { Tag } from "@/components/ui/Tag";
import { useJournalViewModel, type JournalEntry } from "../viewmodels/useJournalViewModel";

export default function JournalScreen() {
  const vm = useJournalViewModel();

  const confirmDelete = (entry: JournalEntry) =>
    Alert.alert("Delete this sighting?", entry.deleteMessage, [
      { text: "Keep", style: "cancel" },
      { text: "Delete", style: "destructive", onPress: () => vm.remove(entry.id) },
    ]);

  return (
    <StarryScreen
      header={
        <ScreenHeader eyebrow="Observation journal" title={"Your\nsightings."}>
          <Tag dot label={vm.countLabel} tone="cyan" />
        </ScreenHeader>
      }
    >
      <FormMessage className="mx-5 mt-4 text-center">{vm.error}</FormMessage>
      {vm.loading ? <StateMessage loading message="Opening your journal…" /> : null}
      {vm.empty ? (
        <StateMessage
          title="Nothing logged yet"
          message="Sightings you save appear here."
        />
      ) : null}

      {vm.entries.map((entry) => (
        <Card key={entry.id} className="mx-5 mt-5">
          <Image
            source={{ uri: entry.photoUri }}
            contentFit="cover"
            className="h-44 w-full"
          />
          <View className="gap-1.5 p-4">
            <View className="flex-row items-center justify-between gap-2">
              <Label className="flex-1">{entry.when}</Label>
              <Tag label={entry.status} tone="gold" />
            </View>
            <Text className="text-[17px] font-semibold text-ink">{entry.title}</Text>
            <Text className="text-[13px] text-muted">{entry.place}</Text>
            {entry.caption ? (
              <Text className="text-sm leading-5 text-ink">{entry.caption}</Text>
            ) : null}
            <Button
              label="Delete"
              accessibilityLabel={entry.deleteLabel}
              variant="ghost"
              onPress={() => confirmDelete(entry)}
            />
          </View>
        </Card>
      ))}

      <Footnote>Your journal is stored only on this phone.</Footnote>
    </StarryScreen>
  );
}
