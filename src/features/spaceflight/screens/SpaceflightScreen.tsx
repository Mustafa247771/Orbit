import { View } from "react-native";

import { Footnote } from "@/components/ui/Footnote";
import { FormMessage } from "@/components/ui/FormMessage";
import { ScreenHeader } from "@/components/ui/ScreenHeader";
import { SectionLabel } from "@/components/ui/SectionLabel";
import { StarryScreen } from "@/components/ui/StarryScreen";
import { StateMessage } from "@/components/ui/StateMessage";
import { ArticleRow } from "../components/ArticleRow";
import { CategoryChips } from "../components/CategoryChips";
import { FeaturedArticle } from "../components/FeaturedArticle";
import { NewsSkeleton } from "../components/NewsSkeleton";
import { NewsTicker } from "../components/NewsTicker";
import { SavedArticlesSheet } from "../components/SavedArticlesSheet";
import { CATEGORIES } from "../model/categories";
import { useSpaceflightViewModel } from "../viewmodels/useSpaceflightViewModel";

export default function SpaceflightScreen() {
  const vm = useSpaceflightViewModel();
  const { featured } = vm;

  return (
    <StarryScreen
      refresh={{ refreshing: vm.refreshing, onRefresh: vm.refresh }}
    >
      <ScreenHeader
        tone="cyan"
        eyebrow="Spaceflight news"
        title={"Signal from\nthe frontier."}
        action={
          vm.canSave
            ? {
                icon: "bookmark",
                label: "Saved articles",
                onPress: () => vm.setSavedOpen(true),
              }
            : undefined
        }
      />

      <NewsTicker headlines={vm.headlines} />
      <CategoryChips
        categories={CATEGORIES}
        value={vm.category}
        onChange={vm.setCategory}
      />
      {vm.savedOpen ? null : (
        <FormMessage className="mx-5 mt-3">{vm.saveError}</FormMessage>
      )}

      {vm.loading ? (
        <NewsSkeleton />
      ) : vm.error && !featured ? (
        <StateMessage
          title="No signal right now"
          message={vm.error}
          onRetry={vm.retry}
        />
      ) : featured ? (
        <>
          <FeaturedArticle
            article={featured}
            onOpen={() => vm.open(featured)}
          />
          {vm.latest.length > 0 && (
            <View className="mx-5 mt-8">
              <SectionLabel title={`Latest · ${vm.latest.length} stories`} />
              {vm.latest.map((article, index) => (
                <ArticleRow
                  key={article.id}
                  article={article}
                  last={index === vm.latest.length - 1}
                  onOpen={() => vm.open(article)}
                  saved={vm.isSaved(article.id)}
                  onToggleSaved={
                    vm.canSave ? () => vm.toggleSaved(article.id) : undefined
                  }
                />
              ))}
            </View>
          )}
        </>
      ) : (
        <StateMessage message="No stories on this topic in the latest feed." />
      )}

      <Footnote>News via Spaceflight News API</Footnote>
      <SavedArticlesSheet
        visible={vm.savedOpen}
        onClose={() => vm.setSavedOpen(false)}
        articles={vm.savedViews}
        loaded={vm.savedLoaded}
        error={vm.saveError}
        onRetry={vm.retrySaved}
        onOpen={vm.open}
        onRemove={vm.toggleSaved}
      />
    </StarryScreen>
  );
}
