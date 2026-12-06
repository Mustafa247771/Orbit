import { act, renderHook, waitFor } from "@testing-library/react-native";
import * as WebBrowser from "expo-web-browser";

import type { Article } from "@/features/spaceflight/model/Article";
import { getNews } from "@/features/spaceflight/model/NewsService";
import { useSpaceflightViewModel } from "@/features/spaceflight/viewmodels/useSpaceflightViewModel";
import { RequestError } from "@/core/network/requestJson";

jest.mock("expo-web-browser", () => ({ openBrowserAsync: jest.fn() }));
jest.mock("@/features/spaceflight/model/NewsService", () => ({ getNews: jest.fn() }));
jest.mock("@/features/auth/viewmodels/AuthProvider", () => ({
  useAuthSession: () => ({ user: null }),
}));
jest.mock("@/viewmodels/useAccountSet", () => {
  const saved = { items: [], has: () => false, toggle: jest.fn(), error: null, retry: jest.fn(), loaded: true };
  return { useAccountSet: () => saved };
});

const mockGetNews = jest.mocked(getNews);
const mockOpen = jest.mocked(WebBrowser.openBrowserAsync);

function article(id: number, title: string): Article {
  return {
    id,
    title,
    summary: "",
    url: `https://example.com/${id}`,
    imageUrl: null,
    site: "Example",
    publishedAt: "2026-01-01T00:00:00Z",
  };
}

const fresh = (...articles: Article[]) => ({ articles, stale: false });

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

beforeEach(() => {
  jest.resetAllMocks();
});

describe("useSpaceflightViewModel load", () => {
  it("keeps the newest load's articles when an older load resolves last", async () => {
    const first = deferred<ReturnType<typeof fresh>>();
    const second = deferred<ReturnType<typeof fresh>>();
    mockGetNews.mockReturnValueOnce(first.promise).mockReturnValueOnce(second.promise);

    const { result } = await renderHook(() => useSpaceflightViewModel());
    await waitFor(() => expect(mockGetNews).toHaveBeenCalledWith("all", false));

    await act(async () => result.current.refresh());
    expect(mockGetNews).toHaveBeenLastCalledWith("all", true);

    await act(async () => second.resolve(fresh(article(2, "Newer"))));
    await act(async () => first.resolve(fresh(article(1, "Older"))));

    expect(result.current.featured?.title).toBe("Newer");
    expect(result.current.loading).toBe(false);
    expect(result.current.refreshing).toBe(false);
  });

  it("shows the newest story first and the rest as the latest list", async () => {
    mockGetNews.mockResolvedValue(fresh(article(1, "A"), article(2, "B"), article(3, "C")));

    const { result } = await renderHook(() => useSpaceflightViewModel());
    await waitFor(() => expect(result.current.loading).toBe(false));

    expect(result.current.featured?.id).toBe(1);
    expect(result.current.latest.map((story) => story.id)).toEqual([2, 3]);
    expect(result.current.headlines).toEqual(["A", "B", "C"]);
  });
});

describe("useSpaceflightViewModel topics", () => {
  it("asks for the chosen topic and drops the old topic's stories at once", async () => {
    const mars = deferred<ReturnType<typeof fresh>>();
    mockGetNews
      .mockResolvedValueOnce(fresh(article(1, "Launch news")))
      .mockReturnValueOnce(mars.promise);

    const { result } = await renderHook(() => useSpaceflightViewModel());
    await waitFor(() => expect(result.current.featured?.title).toBe("Launch news"));

    await act(async () => result.current.selectCategory("mars"));
    expect(result.current.featured).toBeNull();
    expect(result.current.loading).toBe(true);

    await waitFor(() => expect(mockGetNews).toHaveBeenLastCalledWith("mars", false));
    await act(async () => mars.resolve(fresh(article(7, "Rover drives"))));

    expect(result.current.category).toBe("mars");
    expect(result.current.featured?.title).toBe("Rover drives");
  });

  it("ignores a slow answer for the topic that was left", async () => {
    const all = deferred<ReturnType<typeof fresh>>();
    mockGetNews.mockReturnValueOnce(all.promise).mockResolvedValueOnce(fresh(article(7, "Mars story")));

    const { result } = await renderHook(() => useSpaceflightViewModel());
    await waitFor(() => expect(mockGetNews).toHaveBeenCalledTimes(1));
    await act(async () => result.current.selectCategory("mars"));
    await waitFor(() => expect(result.current.featured?.title).toBe("Mars story"));

    await act(async () => all.resolve(fresh(article(1, "General story"))));

    expect(result.current.featured?.title).toBe("Mars story");
  });

  it("offers the topics as plain id and label pairs", async () => {
    mockGetNews.mockResolvedValue(fresh());
    const { result } = await renderHook(() => useSpaceflightViewModel());

    expect(result.current.categories[0]).toEqual({ id: "all", label: "All" });
    expect(result.current.categories.map((topic) => topic.id)).toContain("science");
  });
});

describe("useSpaceflightViewModel problems", () => {
  it("words a failed first load for the reader", async () => {
    mockGetNews.mockRejectedValue(new RequestError("http", "The server answered HTTP 503.", 503));

    const { result } = await renderHook(() => useSpaceflightViewModel());
    await waitFor(() => expect(result.current.loading).toBe(false));

    expect(result.current.error).toBe("The news service is having trouble. Try again later.");
    expect(result.current.featured).toBeNull();
  });

  it("says when the stories come from the phone after a failed refresh", async () => {
    mockGetNews.mockResolvedValue({ articles: [article(1, "Old story")], stale: true });

    const { result } = await renderHook(() => useSpaceflightViewModel());
    await waitFor(() => expect(result.current.loading).toBe(false));

    expect(result.current.notice).toBe("Could not refresh. Showing the stories saved on this phone.");
    expect(result.current.error).toBeNull();
    expect(result.current.featured?.title).toBe("Old story");
  });

  it("keeps the stories and says so when a later refresh fails", async () => {
    mockGetNews
      .mockResolvedValueOnce(fresh(article(1, "Shown")))
      .mockRejectedValueOnce(new RequestError("network", "x"));

    const { result } = await renderHook(() => useSpaceflightViewModel());
    await waitFor(() => expect(result.current.featured?.title).toBe("Shown"));
    await act(async () => result.current.refresh());
    await waitFor(() => expect(result.current.refreshing).toBe(false));

    expect(result.current.featured?.title).toBe("Shown");
    expect(result.current.notice).toBe("Could not refresh. Showing earlier stories.");
  });

  it("says when an article could not be opened and clears it on the next try", async () => {
    mockGetNews.mockResolvedValue(fresh(article(1, "A")));
    mockOpen.mockRejectedValueOnce(new Error("no browser")).mockResolvedValueOnce({ type: "dismiss" } as unknown as WebBrowser.WebBrowserResult);

    const { result } = await renderHook(() => useSpaceflightViewModel());
    await waitFor(() => expect(result.current.featured).not.toBeNull());

    await act(async () => result.current.open(article(1, "A")));
    expect(result.current.listError).toBe("That article could not be opened.");
    expect(result.current.sheetError).toBe("That article could not be opened.");

    await act(async () => result.current.open(article(1, "A")));
    expect(result.current.listError).toBeNull();
  });

  it("forgets an open failure when the saved list is shown or closed", async () => {
    mockGetNews.mockResolvedValue(fresh(article(1, "A")));
    mockOpen.mockRejectedValueOnce(new Error("no browser"));

    const { result } = await renderHook(() => useSpaceflightViewModel());
    await waitFor(() => expect(result.current.featured).not.toBeNull());
    await act(async () => result.current.open(article(1, "A")));
    expect(result.current.sheetError).not.toBeNull();

    await act(async () => result.current.setSavedOpen(true));
    expect(result.current.sheetError).toBeNull();
    expect(result.current.listError).toBeNull();
  });
});
