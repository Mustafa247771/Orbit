import * as WebBrowser from "expo-web-browser";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { useAccountSet } from "@/viewmodels/useAccountSet";
import { timeAgo } from "@/core/time/timeAgo";
import { useAuthSession } from "@/features/auth/viewmodels/AuthProvider";
import type { Article } from "../model/Article";
import { parseSavedArticles } from "../model/articleMapping";
import { CATEGORIES, type CategoryId } from "../model/categories";
import { newsErrorMessage } from "../model/newsErrors";
import { getNews } from "../model/NewsService";

export type ArticleView = Article & { meta: string };

const TICKER_STORIES = 5;
const CLOCK_MS = 60_000;
const PHONE_COPY_NOTICE = "Could not refresh. Showing the stories saved on this phone.";
const KEPT_NOTICE = "Could not refresh. Showing earlier stories.";
const OPEN_FAILED = "That article could not be opened.";
const SAVED_LOAD_FAILED =
  "Your saved articles could not be loaded. Check your connection and try again.";

const TOPICS = CATEGORIES.map(({ id, label }) => ({ id, label }));
const articleId = (article: Article) => String(article.id);

export function useSpaceflightViewModel() {
  const uid = useAuthSession().user?.uid ?? null;
  const saved = useAccountSet<Article>(uid, "savedArticles", {
    parse: parseSavedArticles,
    idOf: articleId,
    messages: { loadFailed: SAVED_LOAD_FAILED },
  });
  const [articles, setArticles] = useState<Article[]>([]);
  const [now, setNow] = useState(() => Date.now());
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fromPhone, setFromPhone] = useState(false);
  const [openError, setOpenError] = useState<string | null>(null);
  const [category, setCategory] = useState<CategoryId>("all");
  const [savedOpen, setSavedSheet] = useState(false);

  const latestRequest = useRef(0);

  // A failure to open a story belongs to the list it happened in.
  const setSavedOpen = useCallback((visible: boolean) => {
    setSavedSheet(visible);
    setOpenError(null);
  }, []);

  const load = useCallback((topic: CategoryId, force: boolean) => {
    const request = ++latestRequest.current;
    return getNews(topic, force)
      .then(
        (latest) => {
          if (request !== latestRequest.current) return;
          setArticles(latest.articles);
          setFromPhone(latest.stale);
          setNow(Date.now());
          setError(null);
        },
        (caught: unknown) => {
          if (request !== latestRequest.current) return;
          setError(newsErrorMessage(caught));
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
    const timer = setTimeout(() => void load(category, false), 0);
    return () => clearTimeout(timer);
  }, [load, category]);

  // "5m ago" labels keep counting while the screen stays open.
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), CLOCK_MS);
    return () => clearInterval(timer);
  }, []);

  const selectCategory = useCallback((next: CategoryId) => {
    // Whatever is still loading belongs to the topic being left.
    latestRequest.current += 1;
    setCategory(next);
    setArticles([]);
    setFromPhone(false);
    setError(null);
    setLoading(true);
  }, []);

  const refresh = useCallback(() => {
    setRefreshing(true);
    void load(category, true);
  }, [load, category]);

  const retry = useCallback(() => {
    setLoading(true);
    void load(category, true);
  }, [load, category]);

  const withMeta = useCallback(
    (list: readonly Article[]): ArticleView[] =>
      list.map((article) => ({
        ...article,
        meta: `${article.site} · ${timeAgo(article.publishedAt, now)}`,
      })),
    [now],
  );

  const views = useMemo(() => withMeta(articles), [articles, withMeta]);
  const savedViews = useMemo(() => withMeta(saved.items), [saved.items, withMeta]);

  const featured = views[0] ?? null;

  const open = useCallback(async (article: Article) => {
    setOpenError(null);
    try {
      await WebBrowser.openBrowserAsync(article.url);
    } catch {
      setOpenError(OPEN_FAILED);
    }
  }, []);

  const notice = fromPhone ? PHONE_COPY_NOTICE : error && featured ? KEPT_NOTICE : null;

  return {
    loading,
    refreshing,
    /** Why there are no stories to show; null while there are some. */
    error: featured ? null : error,
    /** A calm note above the stories, e.g. when a refresh failed. */
    notice,
    refresh,
    retry,
    categories: TOPICS,
    category,
    selectCategory,
    featured,
    latest: views.slice(1),
    headlines: views.slice(0, TICKER_STORIES).map((article) => article.title),
    open,
    canSave: uid !== null,
    isSaved: (id: number) => saved.has(String(id)),
    toggleSaved: (id: number) => {
      const article =
        articles.find((item) => item.id === id) ?? saved.items.find((item) => item.id === id);
      if (article) saved.toggle(article);
    },
    /** Problem with saving or opening, shown above the stories. */
    listError: openError ?? (savedOpen ? null : saved.error),
    /** The same, for the saved-articles sheet that covers the stories. */
    sheetError: saved.error ?? openError,
    retrySaved: saved.retry,
    savedViews,
    savedLoaded: saved.loaded,
    savedOpen,
    setSavedOpen,
  };
}
