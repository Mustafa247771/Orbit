import { View } from "react-native";

import { CategoryChips } from "@/components/ui/CategoryChips";
import { Footnote } from "@/components/ui/Footnote";
import { FormMessage } from "@/components/ui/FormMessage";
import { ScreenHeader } from "@/components/ui/ScreenHeader";
import { SectionLabel } from "@/components/ui/SectionLabel";
import { StarryScreen } from "@/components/ui/StarryScreen";
import { StateMessage } from "@/components/ui/StateMessage";
import { ArticleRow } from "../components/ArticleRow";
import { FeaturedArticle } from "../components/FeaturedArticle";
import { NewsSkeleton } from "../components/NewsSkeleton";
import { NewsTicker } from "../components/NewsTicker";
import { SavedArticlesSheet } from "../components/SavedArticlesSheet";
import { useSpaceflightViewModel } from "../viewmodels/useSpaceflightViewModel";

export default function SpaceflightScreen() {
  const vm = useSpaceflightViewModel();
  const { featured } = vm;

  return (
    <StarryScreen
      refresh={{ refreshing: vm.refreshing, onRefresh: vm.refresh }}
      header={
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
      }
    >
      <NewsTicker headlines={vm.headlines} />
      <CategoryChips
        categories={vm.categories}
        value={vm.category}
        onChange={vm.selectCategory}
      />
      <FormMessage className="mx-5 mt-3">{vm.listError}</FormMessage>
      <FormMessage tone="gold" className="mx-5 mt-3">
        {vm.notice}
      </FormMessage>

      {vm.loading ? (
        <NewsSkeleton />
      ) : vm.error ? (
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
            saved={vm.isSaved(featured.id)}
            onToggleSaved={
              vm.canSave ? () => vm.toggleSaved(featured.id) : undefined
            }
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
        <StateMessage message="No recent stories on this topic." />
      )}

      <Footnote>News via Spaceflight News API</Footnote>
      <SavedArticlesSheet
        visible={vm.savedOpen}
        onClose={() => vm.setSavedOpen(false)}
        articles={vm.savedViews}
        loaded={vm.savedLoaded}
        error={vm.sheetError}
        onRetry={vm.retrySaved}
        onOpen={vm.open}
        onRemove={vm.toggleSaved}
      />
    </StarryScreen>
  );
}
