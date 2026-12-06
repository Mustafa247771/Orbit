import "./helpers/register-source-aliases.mjs";
import assert from "node:assert/strict";
import test from "node:test";

const { cleanSummary, mapArticle, parseApiArticles, parseArticles, parseSavedArticles } =
  await import("../src/features/spaceflight/model/articleMapping.ts");
const { matchesCategory } = await import("../src/features/spaceflight/model/categories.ts");
const { newsCacheKey, newsUrl } = await import("../src/features/spaceflight/model/newsQuery.ts");

const apiArticle = {
  id: 1,
  title: "Starship flies",
  summary: "A test flight.",
  url: "https://example.com/a",
  image_url: "",
  news_site: "Example",
  published_at: "2026-11-20T10:00:00Z",
  featured: false,
};

test("mapArticle renames fields and turns an empty image into null", () => {
  const article = mapArticle(apiArticle);
  assert.equal(article.site, "Example");
  assert.equal(article.publishedAt, "2026-11-20T10:00:00Z");
  assert.equal(article.imageUrl, null);
  assert.equal("featured" in article, false);
});

test("parseApiArticles drops incomplete stories and links that are not web pages", () => {
  const articles = parseApiArticles({
    results: [
      apiArticle,
      { ...apiArticle, id: 2, title: undefined },
      { ...apiArticle, id: 3, url: "javascript:alert(1)" },
      "x",
    ],
  });
  assert.deepEqual(articles.map((article) => article.id), [1]);
});

test("parseApiArticles tells an empty list from an answer that is not a list", () => {
  assert.deepEqual(parseApiArticles({ results: [] }), []);
  assert.equal(parseApiArticles(undefined), null);
  assert.equal(parseApiArticles({ detail: "maintenance" }), null);
  assert.equal(parseApiArticles({ results: "none" }), null);
});

test("parseArticles accepts only a list of complete stories", () => {
  const articles = parseApiArticles({ results: [apiArticle] });
  assert.deepEqual(parseArticles(articles), articles);
  assert.deepEqual(parseArticles([]), []);
  assert.equal(parseArticles(null), null);
  assert.equal(parseArticles([{ id: 1 }]), null);
});

test("parseSavedArticles keeps the good entries when one is damaged", () => {
  const good = mapArticle(apiArticle);
  assert.deepEqual(parseSavedArticles([good, { id: 9 }, null]), [good]);
  // Stories saved before the "featured" flag was dropped still load.
  assert.deepEqual(parseSavedArticles([{ ...good, featured: true }]).map((a) => a.id), [1]);
  assert.deepEqual(parseSavedArticles(null), []);
  assert.deepEqual(parseSavedArticles("broken"), []);
});

test("cleanSummary removes the blog footer and marks a cut-off text", () => {
  assert.equal(
    cleanSummary(
      "Blue Origin has completed the first hotfire at…\nThe post Blue Origin fires up first New Glenn GS2 appeared first on NASASpaceFlight.com.",
    ),
    "Blue Origin has completed the first hotfire at…",
  );
  assert.equal(
    cleanSummary("Ministers redirect money. The post Title of the story appeared first on European Spaceflight."),
    "Ministers redirect money.",
  );
  assert.equal(
    cleanSummary("It was tasked with creating a movie. From the time the […]"),
    "It was tasked with creating a movie. From the time the…",
  );
  assert.equal(cleanSummary("A plain summary. "), "A plain summary.");
  assert.equal(
    cleanSummary("The post-launch review went well."),
    "The post-launch review went well.",
  );
});

test("mapArticle cleans the summary", () => {
  const article = mapArticle({ ...apiArticle, summary: "Short text […]" });
  assert.equal(article.summary, "Short text…");
});

const story = (title, summary = "") => ({ title, summary });

test("matchesCategory matches whole words only", () => {
  assert.equal(matchesCategory(story("Marshall Space Flight Center news"), "mars"), false);
  assert.equal(matchesCategory(story("A Martian sunrise"), "mars"), true);
  assert.equal(matchesCategory(story("Moonshot ambitions"), "moon"), false);
  assert.equal(matchesCategory(story("Artemis crew named"), "moon"), true);
  assert.equal(matchesCategory(story("Relaunch plans"), "launches"), false);
  assert.equal(matchesCategory(story("Launch window opens"), "launches"), true);
});

test("matchesCategory reads the summary too and always accepts All", () => {
  assert.equal(matchesCategory(story("News", "A distant exoplanet"), "science"), true);
  assert.equal(matchesCategory(story("ISS reboost"), "station"), true);
  assert.equal(matchesCategory(story("Anything"), "all"), true);
  assert.equal(matchesCategory(story("Anything"), "mars"), false);
});

test("newsUrl asks the API for the topic, not only for the newest stories", () => {
  assert.equal(
    newsUrl("all"),
    "https://api.spaceflightnewsapi.net/v4/articles/?limit=24",
  );
  const mars = newsUrl("mars");
  assert.match(mars, /limit=60/);
  assert.match(mars, /summary_contains_one=mars,martian$/);
  assert.match(newsUrl("station"), /summary_contains_one=space%20station,spacewalk$/);
});

test("every topic has its own cache file", () => {
  const keys = ["all", "launches", "station", "moon", "mars", "science"].map(newsCacheKey);
  assert.equal(new Set(keys).size, keys.length);
  assert.equal(newsCacheKey("all"), "spaceflight-news-v2.json");
});
