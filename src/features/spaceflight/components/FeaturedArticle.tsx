import { Text, View } from "react-native";

import { HeroImageCard } from "@/components/ui/HeroImageCard";
import { Icon } from "@/components/ui/Icon";
import { Label } from "@/components/ui/Label";
import { Tag } from "@/components/ui/Tag";
import colors from "@/theme/colors";
import type { ArticleView } from "../viewmodels/useSpaceflightViewModel";
import { SaveArticleButton } from "./SaveArticleButton";

type FeaturedArticleProps = {
  article: ArticleView;
  onOpen: () => void;
  /** Omitted for guests, who have no account to save to. */
  saved?: boolean;
  onToggleSaved?: () => void;
};

export function FeaturedArticle({
  article,
  onOpen,
  saved = false,
  onToggleSaved,
}: FeaturedArticleProps) {
  return (
    <HeroImageCard
      imageUrl={article.imageUrl}
      tag={<Tag label="Newest" tone="cyan" />}
      onPress={onOpen}
      accessibilityLabel={`${article.title}. ${article.meta}`}
    >
      <Label>{article.meta}</Label>
      <Text
        numberOfLines={3}
        className="font-display text-[22px] leading-[27px] text-ink"
      >
        {article.title}
      </Text>
      <Text numberOfLines={3} className="text-sm leading-[21px] text-muted">
        {article.summary}
      </Text>
      <View className="mt-1 flex-row items-center justify-between">
        <Label className="flex-1">Read on {article.site}</Label>
        {onToggleSaved ? (
          <SaveArticleButton saved={saved} onPress={onToggleSaved} />
        ) : null}
        <View className="h-11 w-11 items-center justify-center rounded-full bg-cyan">
          <Icon name="open" color={colors.space} />
        </View>
      </View>
    </HeroImageCard>
  );
}
