import { act, renderHook, waitFor } from "@testing-library/react-native";

import type { Article } from "@/features/spaceflight/model/Article";
import { getLatestNews } from "@/features/spaceflight/model/NewsService";
import { useSpaceflightViewModel } from "@/features/spaceflight/viewmodels/useSpaceflightViewModel";

jest.mock("expo-web-browser", () => ({ openBrowserAsync: jest.fn() }));
jest.mock("@/features/spaceflight/model/NewsService", () => ({ getLatestNews: jest.fn() }));
jest.mock("@/features/auth/viewmodels/AuthProvider", () => ({
  useAuthSession: () => ({ user: null }),
}));
jest.mock("@/core/storage/accountSet", () => {
  const saved = { items: [], has: () => false, toggle: jest.fn(), error: null, retry: jest.fn(), loaded: true };
  return { useAccountSet: () => saved };
});

const mockGetLatestNews = jest.mocked(getLatestNews);

function article(id: number, title: string): Article {
  return {
    id,
    title,
    summary: "",
    url: `https://example.com/${id}`,
    imageUrl: null,
    site: "Example",
    publishedAt: "2026-01-01T00:00:00Z",
    featured: true,
  };
}

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

describe("useSpaceflightViewModel load", () => {
  it("keeps the newest load's articles when an older load resolves last", async () => {
    const first = deferred<Article[]>();
    const second = deferred<Article[]>();
    mockGetLatestNews.mockReturnValueOnce(first.promise).mockReturnValueOnce(second.promise);

    const { result } = await renderHook(() => useSpaceflightViewModel());
    await waitFor(() => expect(mockGetLatestNews).toHaveBeenCalledWith(false));

    await act(async () => result.current.refresh());
    expect(mockGetLatestNews).toHaveBeenLastCalledWith(true);

    await act(async () => second.resolve([article(2, "Newer")]));
    await act(async () => first.resolve([article(1, "Older")]));

    expect(result.current.featured?.title).toBe("Newer");
    expect(result.current.loading).toBe(false);
    expect(result.current.refreshing).toBe(false);
  });
});
