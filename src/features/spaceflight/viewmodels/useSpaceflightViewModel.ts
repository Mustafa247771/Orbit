import * as WebBrowser from "expo-web-browser";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { useAccountSet } from "@/core/storage/accountSet";
import { timeAgo } from "@/core/time/timeAgo";
import { useAuthSession } from "@/features/auth/viewmodels/AuthProvider";
import type { Article } from "../model/Article";
import { parseArticles } from "../model/articleMapping";
import { matchesCategory, type CategoryId } from "../model/categories";
import { getLatestNews } from "../model/NewsService";

export type ArticleView = Article & { meta: string };

const TICKER_STORIES = 5;

export function useSpaceflightViewModel() {
  const uid = useAuthSession().user?.uid ?? null;
  const saved = useAccountSet<Article>(uid, "savedArticles", {
    parse: (raw) => parseArticles(raw) ?? [],
    idOf: (article) => String(article.id),
    messages: {
      loadFailed: "Your saved articles could not be loaded. Check your connection and try again.",
    },
  });
  const [articles, setArticles] = useState<Article[]>([]);
  const [fetchedAt, setFetchedAt] = useState(() => Date.now());
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [category, setCategory] = useState<CategoryId>("all");
  const [savedOpen, setSavedOpen] = useState(false);

  const latestRequest = useRef(0);

  const load = useCallback((force: boolean) => {
    const request = ++latestRequest.current;
    return getLatestNews(force)
      .then(
        (latest) => {
          if (request !== latestRequest.current) return;
          setArticles(latest);
          setFetchedAt(Date.now());
          setError(null);
        },
        (caught: unknown) => {
          if (request !== latestRequest.current) return;
          setError(
            caught instanceof Error ? caught.message : "News is unavailable.",
          );
        },
      )
      .finally(() => {
        if (request !== latestRequest.current) return;
        setLoading(false);
        setRefreshing(false);
      });
  }, []);

  useEffect(() => {
    // Deferred so the load's state updates do not run inside the effect itself.
    const timer = setTimeout(() => void load(false), 0);
    return () => clearTimeout(timer);
  }, [load]);

  const refresh = useCallback(() => {
    setRefreshing(true);
    void load(true);
  }, [load]);

  const retry = useCallback(() => {
    setLoading(true);
    void load(true);
  }, [load]);

  const withMeta = useCallback(
    (list: readonly Article[]): ArticleView[] =>
      list.map((article) => ({
        ...article,
        meta: `${article.site} · ${timeAgo(article.publishedAt, fetchedAt)}`,
      })),
    [fetchedAt],
  );

  const views = useMemo(() => withMeta(articles), [articles, withMeta]);
  const savedViews = useMemo(() => withMeta(saved.items), [saved.items, withMeta]);

  const filtered = useMemo(
    () => views.filter((article) => matchesCategory(article, category)),
    [views, category],
  );

  const featured = filtered.find((article) => article.featured) ?? filtered[0];

  const open = useCallback((article: Article) => {
    void WebBrowser.openBrowserAsync(article.url);
  }, []);

  return {
    loading,
    refreshing,
    error,
    refresh,
    retry,
    category,
    setCategory,
    featured: featured ?? null,
    latest: filtered.filter((article) => article !== featured),
    headlines: views.slice(0, TICKER_STORIES).map((article) => article.title),
    open,
    canSave: uid !== null,
    isSaved: (id: number) => saved.has(String(id)),
    toggleSaved: (id: number) => {
      const article = articles.find((item) => item.id === id) ?? saved.items.find((item) => item.id === id);
      if (article) saved.toggle(article);
    },
    saveError: saved.error,
    retrySaved: saved.retry,
    savedViews,
    savedLoaded: saved.loaded,
    savedOpen,
    setSavedOpen,
  };
}
