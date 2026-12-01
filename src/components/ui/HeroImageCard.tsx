import { Image } from "expo-image";
import type { ReactNode } from "react";
import { Pressable, View } from "react-native";

import { Card } from "./Card";

type HeroImageCardProps = {
  imageUrl: string | null;
  /** Shown over the image's top-left corner, usually a Tag. */
  tag?: ReactNode;
  onPress?: () => void;
  accessibilityLabel?: string;
  children: ReactNode;
};

/** The featured item of a list: a 208px photo header above padded content. */
export function HeroImageCard({
  imageUrl,
  tag,
  onPress,
  accessibilityLabel,
  children,
}: HeroImageCardProps) {
  const card = (
    <Card className="mx-5 mt-5">
      <View className="h-52 bg-space">
        {imageUrl ? (
          <Image
            source={{ uri: imageUrl }}
            contentFit="cover"
            transition={300}
            className="flex-1"
          />
        ) : null}
        {tag ? <View className="absolute left-3.5 top-3.5">{tag}</View> : null}
      </View>
      <View className="gap-2.5 p-[18px]">{children}</View>
    </Card>
  );

  if (!onPress) return card;

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      className="active:opacity-80"
    >
      {card}
    </Pressable>
  );
}
