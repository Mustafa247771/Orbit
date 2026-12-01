import { Image } from "expo-image";
import { Pressable, Text, View } from "react-native";

import { Icon } from "@/components/ui/Icon";
import { Label } from "@/components/ui/Label";
import { ListRow } from "@/components/ui/ListRow";
import { selectionHaptic } from "@/core/preferences";
import colors from "@/theme/colors";
import type { ArticleView } from "../viewmodels/useSpaceflightViewModel";

type ArticleRowProps = {
  article: ArticleView;
  last: boolean;
  onOpen: () => void;
  /** Omitted for guests, who have no account to save to. */
  saved?: boolean;
  onToggleSaved?: () => void;
};

export function ArticleRow({
  article,
  last,
  onOpen,
  saved = false,
  onToggleSaved,
}: ArticleRowProps) {
  return (
    <ListRow
      last={last}
      onPress={onOpen}
      accessibilityLabel={`${article.title}. ${article.meta}`}
      leading={
        <View className="h-[84px] w-[84px] overflow-hidden rounded-2xl border border-line bg-surface">
          {article.imageUrl ? (
            <Image
              source={{ uri: article.imageUrl }}
              contentFit="cover"
              transition={300}
              className="flex-1"
            />
          ) : null}
        </View>
      }
    >
      <View className="flex-row items-start gap-2">
        <Label numberOfLines={1} className="flex-1">
          {article.meta}
        </Label>
        {onToggleSaved ? (
          <Pressable
            onPress={() => {
              selectionHaptic();
              onToggleSaved();
            }}
            accessibilityRole="button"
            accessibilityLabel={saved ? "Remove from saved" : "Save article"}
            accessibilityState={{ selected: saved }}
            className="-mr-2.5 -mt-3.5 h-11 w-11 items-center justify-center active:opacity-60"
          >
            <Icon
              name={saved ? "bookmarkFilled" : "bookmark"}
              color={saved ? colors.cyan : colors.muted}
            />
          </Pressable>
        ) : null}
      </View>
      <Text
        numberOfLines={3}
        className="text-[15px] font-semibold leading-[21px] text-ink"
      >
        {article.title}
      </Text>
    </ListRow>
  );
}
