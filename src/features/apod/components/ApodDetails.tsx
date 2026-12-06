import { Image } from "expo-image";
import { Pressable, Text, View } from "react-native";

import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Icon } from "@/components/ui/Icon";
import { Label } from "@/components/ui/Label";
import { useApodImageViewModel } from "../viewmodels/useApodImageViewModel";
import { useReduceMotion } from "@/viewmodels/useReduceMotion";
import colors from "@/theme/colors";
import type { CardView, StoryView } from "../viewmodels/apodViews";

export type ApodDetailsProps = {
  story: StoryView;
  archive: readonly CardView[];
  savedCount: number;
  savedText: string;
  onOpenStory: () => void;
  onSelectDay: (date: string) => void;
  onOpenSaved: () => void;
};

function ArchiveCard({
  entry,
  onSelect,
}: {
  entry: CardView;
  onSelect: () => void;
}) {
  const image = useApodImageViewModel();
  const reduceMotion = useReduceMotion();
  const uri = entry.imageUri;
  return (
    <Pressable
      onPress={onSelect}
      accessibilityRole="button"
      accessibilityLabel={`Explore ${entry.date}: ${entry.title}`}
      className="mb-3 active:opacity-60"
    >
      <Card>
        <View>
          <View className="h-40 items-center justify-center bg-shade">
            {uri && image.status !== "error" ? (
              <Image
                source={{ uri }}
                contentFit="cover"
                transition={reduceMotion ? 0 : 150}
                accessibilityLabel={entry.title}
                className="h-full w-full"
                onLoad={image.onLoad}
                onError={image.onError}
              />
            ) : (
              <Icon name="photo" size={28} color={colors.muted} />
            )}
          </View>
          <View className="gap-2 p-4">
            <Label>{entry.date}</Label>
            <Text numberOfLines={2} className="font-display text-lg text-ink">
              {entry.title}
            </Text>
            <View className="flex-row items-center gap-1">
              <Label tone="cyan">Explore day</Label>
              <Icon name="open" size={14} color={colors.cyan} />
            </View>
          </View>
        </View>
      </Card>
    </Pressable>
  );
}

export function ApodDetails({
  story,
  archive,
  savedCount,
  savedText,
  onOpenStory,
  onSelectDay,
  onOpenSaved,
}: ApodDetailsProps) {
  return (
    <View className="px-6">
      <View className="mt-8 gap-4 border-y border-edge-dim py-7">
        <Label>Inside the discovery</Label>
        <Text
          accessibilityRole="header"
          className="font-display text-[29px] leading-[33px] text-ink"
        >
          About this discovery
        </Text>
        <Text selectable className="text-sm leading-6 text-haze">
          {story.explanation}
        </Text>
        <Text selectable className="text-xs leading-5 text-muted">
          {story.credit}
        </Text>
        <Button
          label="Read the full story"
          variant="ghost"
          tone="cyan"
          icon="open"
          onPress={onOpenStory}
        />
      </View>
      <View className="mt-8 gap-2">
        <Label>Keep exploring</Label>
        <Text
          accessibilityRole="header"
          className="mb-3 font-display text-[30px] text-ink"
        >
          The archive.
        </Text>
        {archive.map((day) => (
          <ArchiveCard
            key={day.key}
            entry={day}
            onSelect={() => onSelectDay(day.date)}
          />
        ))}
        {archive.length === 0 ? (
          <Text className="py-4 text-sm text-muted">
            Recent discoveries will appear here.
          </Text>
        ) : null}
      </View>
      <View className="mt-5 flex-row items-center gap-3 border-y border-edge-dim py-6">
        <Icon name="bookmark" size={23} color={colors.gold} />
        <View className="flex-1 gap-1">
          <Text className="font-display text-base text-ink">
            Saved discoveries
          </Text>
          <Text className="text-xs text-muted">{savedText}</Text>
        </View>
        <Button
          label="View"
          accessibilityLabel={`Open saved discoveries, ${savedCount} saved`}
          variant="ghost"
          tone="gold"
          onPress={onOpenSaved}
        />
      </View>
    </View>
  );
}
