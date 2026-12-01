import "./helpers/register-source-aliases.mjs";
import assert from "node:assert/strict";
import test from "node:test";

const { mapArticle, parseApiArticles, parseArticles } = await import(
  "../src/features/spaceflight/model/articleMapping.ts"
);
const { matchesCategory } = await import("../src/features/spaceflight/model/categories.ts");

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
});

test("parseApiArticles drops incomplete stories", () => {
  const articles = parseApiArticles({
    results: [apiArticle, { ...apiArticle, id: 2, title: undefined }, "x"],
  });
  assert.deepEqual(articles.map((article) => article.id), [1]);
  assert.deepEqual(parseApiArticles(undefined), []);
});

test("parseArticles accepts only a list of complete stories", () => {
  const articles = parseApiArticles({ results: [apiArticle] });
  assert.deepEqual(parseArticles(articles), articles);
  assert.deepEqual(parseArticles([]), []);
  assert.equal(parseArticles(null), null);
  assert.equal(parseArticles([{ id: 1 }]), null);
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
