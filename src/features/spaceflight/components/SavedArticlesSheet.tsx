import { ScrollView } from "react-native";

import { FormMessage } from "@/components/ui/FormMessage";
import { Sheet } from "@/components/ui/Sheet";
import { StateMessage } from "@/components/ui/StateMessage";
import type { Article } from "../model/Article";
import type { ArticleView } from "../viewmodels/useSpaceflightViewModel";
import { ArticleRow } from "./ArticleRow";

type SavedArticlesSheetProps = {
  visible: boolean;
  onClose: () => void;
  articles: readonly ArticleView[];
  loaded: boolean;
  error: string | null;
  onRetry: () => void;
  onOpen: (article: Article) => void;
  onRemove: (id: number) => void;
};

/** The signed-in reader's saved stories, with a bookmark to remove each one. */
export function SavedArticlesSheet({
  visible,
  onClose,
  articles,
  loaded,
  error,
  onRetry,
  onOpen,
  onRemove,
}: SavedArticlesSheetProps) {
  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      closeLabel="Close saved articles"
      eyebrow="Spaceflight news"
      title="Saved articles"
    >
      <FormMessage className="mt-3">{error}</FormMessage>
      {!loaded ? (
        <StateMessage loading message="Loading your saved articles…" />
      ) : articles.length === 0 ? (
        <StateMessage
          title="Nothing saved yet"
          message="Tap the bookmark on a story to keep it here."
          onRetry={error ? onRetry : undefined}
        />
      ) : (
        <ScrollView contentContainerClassName="pb-2 pt-2">
          {articles.map((article, index) => (
            <ArticleRow
              key={article.id}
              article={article}
              last={index === articles.length - 1}
              onOpen={() => onOpen(article)}
              saved
              onToggleSaved={() => onRemove(article.id)}
            />
          ))}
        </ScrollView>
      )}
    </Sheet>
  );
}
