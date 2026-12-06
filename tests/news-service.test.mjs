import assert from "node:assert/strict";
import test from "node:test";
import { mockModule } from "./helpers/mock-modules.mjs";

const store = new Map();
globalThis.__newsStore = store;
mockModule(
  "@/core/storage/jsonCache",
  `export const readJson = async (key) => globalThis.__newsStore.get(key) ?? null;
export const writeJson = async (key, value) => { globalThis.__newsStore.set(key, value); };`,
);

const { getNews } = await import("../src/features/spaceflight/model/NewsService.ts");
const { newsErrorMessage } = await import("../src/features/spaceflight/model/newsErrors.ts");
const { RequestError } = await import("../src/core/network/requestJson.ts");

const KEY = "spaceflight-news-v2.json";
const HOUR = 60 * 60 * 1000;

const story = (id, title, summary = "Summary.") => ({
  id,
  title,
  summary,
  url: `https://example.com/${id}`,
  imageUrl: null,
  site: "Example",
  publishedAt: "2026-12-01T00:00:00Z",
});
const apiStory = (id, title, summary = "Summary.") => ({
  id,
  title,
  summary,
  url: `https://example.com/${id}`,
  image_url: "",
  news_site: "Example",
  published_at: "2026-12-01T00:00:00Z",
  featured: false,
});

const seed = (key, ageMs, value) => store.set(key, { fetchedAt: Date.now() - ageMs, value });
const offline = () => {
  globalThis.fetch = async () => {
    throw new TypeError("Network request failed");
  };
};
const answer = (status, body) => {
  globalThis.fetch = async () => new Response(JSON.stringify(body), { status });
};
const failure = async (promise) => promise.then(() => null, (error) => error);

test.beforeEach(() => store.clear());

test("a refresh that fell back to the phone's copy says so", async () => {
  seed(KEY, 48 * HOUR, [story(1, "Old story")]);
  offline();

  const result = await getNews("all", true);

  assert.deepEqual(result.articles.map((article) => article.title), ["Old story"]);
  assert.equal(result.stale, true);
});

test("a forced refresh handed a recent phone copy also says so", async () => {
  seed(KEY, 60_000, [story(1, "Recent story")]);
  offline();

  assert.equal((await getNews("all", true)).stale, true);
  assert.equal((await getNews("all", false)).stale, false);
});

test("a fresh answer is not stale and is stored", async () => {
  answer(200, { results: [apiStory(2, "New story")] });

  const result = await getNews("all", true);

  assert.equal(result.stale, false);
  assert.deepEqual(store.get(KEY).value.map((article) => article.id), [2]);
});

test("first open offline fails with something the viewmodel can word", async () => {
  offline();
  const error = await failure(getNews("all"));

  assert.ok(error instanceof RequestError);
  assert.equal(error.kind, "network");
  assert.equal(newsErrorMessage(error), "Could not reach the news service. Check your connection.");
});

test("error wording covers limits, timeouts and server trouble", () => {
  assert.match(newsErrorMessage(new RequestError("http", "x", 429)), /limiting requests/);
  assert.match(newsErrorMessage(new RequestError("timeout", "x")), /too long/);
  assert.match(newsErrorMessage(new RequestError("http", "The server answered HTTP 503.", 503)), /having trouble/);
  assert.equal(newsErrorMessage(new Error("boom")), "News is unavailable right now.");
});

test("an answer that is not a list of stories keeps the saved stories", async () => {
  seed(KEY, HOUR, [story(1, "Good story")]);
  answer(200, { detail: "maintenance" });

  const result = await getNews("all", true);

  assert.deepEqual(result.articles.map((article) => article.title), ["Good story"]);
  assert.equal(result.stale, true);
  assert.deepEqual(store.get(KEY).value.map((article) => article.id), [1]);
});

test("a real empty answer is still shown as no stories", async () => {
  answer(200, { results: [] });
  assert.deepEqual((await getNews("mars", true)).articles, []);
});

test("a topic keeps only stories that use its words and has its own cache", async () => {
  answer(200, {
    results: [
      apiStory(1, "Marshall Space Flight Center news"),
      apiStory(2, "A Martian sunrise"),
      apiStory(3, "Plans", "New Mars rover tests"),
    ],
  });

  const result = await getNews("mars", true);

  assert.deepEqual(result.articles.map((article) => article.id), [2, 3]);
  assert.ok(store.has("spaceflight-news-v2-mars.json"));
  assert.equal(store.has(KEY), false);
});

test("a topic shows at most 24 stories", async () => {
  answer(200, {
    results: Array.from({ length: 40 }, (_, index) => apiStory(index + 1, "Mars news")),
  });
  assert.equal((await getNews("mars", true)).articles.length, 24);
});

test("summaries are cleaned before they are stored", async () => {
  answer(200, {
    results: [apiStory(1, "Ship 43", "Static fire soon…\nThe post Ship 43 appeared first on Example.")],
  });
  await getNews("all", true);
  assert.equal(store.get(KEY).value[0].summary, "Static fire soon…");
});
