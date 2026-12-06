import "./helpers/register-source-aliases.mjs";
import assert from "node:assert/strict";
import fs from "node:fs";
import test, { afterEach, beforeEach, mock } from "node:test";
const { API_TIMEOUT_MS, getDay, getRange, resetApiPause } =
  await import("../src/features/apod/model/ApodService.ts");
const { emptyApodCache, freshEntry, mergeEntries, parseCache } =
  await import("../src/features/apod/model/apodCache.ts");
const {
  decodeEntities,
  isPlaceholderEntry,
  parseApodPage,
  parseApodPost,
  parseApodPosts,
} = await import("../src/features/apod/model/apodPageParsing.ts");

const originalFetch = globalThis.fetch;
beforeEach(() => {
  resetApiPause();
  mock.timers.enable({ apis: ["Date", "setTimeout"], now: 1000 });
});
afterEach(() => {
  mock.timers.reset();
  globalThis.fetch = originalFetch;
});

const posts = JSON.parse(
  fs.readFileSync(
    new URL("./fixtures/apod-posts.json", import.meta.url),
    "utf8",
  ),
);
const entries = parseApodPosts(posts);
const byDate = (date) => entries.find((entry) => entry.date === date);

const LOGO =
  "https://science.nasa.gov/wp-content/themes/nasa-child/assets/images/nasa-logo@2x.png";
const placeholder = (date) => ({
  date,
  title: "NASA Science",
  explanation: "",
  media_type: "image",
  url: LOGO,
  hdurl: LOGO,
});

// Answers the NASA API and the NASA pages from memory, and records what was asked.
// `api` may also be "hang" (never answers, so its timer decides) or "offline".
function mockFetch({ api, site = posts, siteStatus = 200 }) {
  const calls = [];
  globalThis.fetch = async (url) => {
    const text = String(url);
    calls.push(text);
    if (!text.includes("api.nasa.gov"))
      return new Response(JSON.stringify(site), { status: siteStatus });
    if (api === "hang") return new Promise(() => {});
    if (api === "offline") throw new TypeError("offline");
    return new Response(JSON.stringify(api.body), { status: api.status });
  };
  return calls;
}

const apiCalls = (calls) =>
  calls.filter((url) => url.includes("api.nasa.gov")).length;
const siteCalls = (calls) =>
  calls.filter((url) => url.includes("science.nasa.gov")).length;

// Runs the API timeout of a request that was just started.
const expireApi = () => mock.timers.tick(API_TIMEOUT_MS);

// A dropped connection is retried once after a short pause.
async function skipRetryPause() {
  await new Promise((resolve) => setImmediate(resolve));
  mock.timers.tick(800);
}

test("getDay: a working API answer is used as it is", async () => {
  const good = {
    ...placeholder("2024-06-01"),
    title: "Real",
    url: "https://example.com/real.jpg",
    hdurl: "",
  };
  const calls = mockFetch({ api: { status: 200, body: good } });
  const day = await getDay("2024-06-01");
  assert.equal(day.title, "Real");
  assert.equal(calls.length, 1);
});

test("getDay: a placeholder from the API is replaced by the NASA page", async () => {
  const calls = mockFetch({
    api: { status: 200, body: placeholder("2024-06-01") },
  });
  const day = await getDay("2024-06-01");
  assert.equal(day.title, "Stereo Helene");
  assert.equal(calls.filter((url) => url.includes("api.nasa.gov")).length, 1);
  await getDay("2026-11-10");
  assert.equal(calls.filter((url) => url.includes("api.nasa.gov")).length, 1);
});

test("getDay: server errors use the NASA page, and the broken API is skipped afterwards", async () => {
  const calls = mockFetch({ api: { status: 500, body: { msg: "boom" } } });
  const day = await getDay("2026-11-10");
  assert.equal(day.title, "Saturn Behind the Moon");
  assert.equal(calls.filter((url) => url.includes("api.nasa.gov")).length, 1);
  const before = calls.length;
  await getDay("2026-10-18");
  assert.equal(
    calls.slice(before).some((url) => url.includes("api.nasa.gov")),
    false,
  );
  mock.timers.tick(600_000);
  await getDay("2026-10-18");
  assert.equal(calls.filter((url) => url.includes("api.nasa.gov")).length, 2);
});

test("getDay: a slow API falls back to the NASA page and is skipped afterwards", async () => {
  const calls = mockFetch({ api: "hang" });
  const pending = getDay("2026-11-10");
  expireApi();
  assert.equal((await pending).title, "Saturn Behind the Moon");
  assert.equal(apiCalls(calls), 1);
  await getDay("2026-10-18");
  assert.equal(apiCalls(calls), 1);
});

test("getRange: a slow API falls back to the NASA pages and is skipped afterwards", async () => {
  const calls = mockFetch({ api: "hang" });
  const pending = getRange("2026-10-18", "2026-11-10");
  expireApi();
  assert.equal((await pending).length, 3);
  await getRange("2026-10-18", "2026-11-10");
  assert.equal(apiCalls(calls), 1);
});

test("getDay: an unreachable API falls back to the NASA page without being paused", async () => {
  const calls = mockFetch({ api: "offline" });
  for (const asked of [2, 4]) {
    const pending = getDay("2026-11-10");
    await skipRetryPause();
    assert.equal((await pending).title, "Saturn Behind the Moon");
    assert.equal(apiCalls(calls), asked);
  }
  assert.equal(siteCalls(calls), 2);
});

test("getRange: an unreachable API falls back to the NASA pages", async () => {
  mockFetch({ api: "offline" });
  const pending = getRange("2026-10-18", "2026-11-10");
  await skipRetryPause();
  assert.equal((await pending).length, 3);
});

test("getDay and getRange: no API and failing pages are reported as no connection", async () => {
  mockFetch({ api: "offline", siteStatus: 500 });
  for (const load of [
    () => getDay("2026-11-10"),
    () => getRange("2026-10-18", "2026-11-10"),
  ]) {
    const pending = assert.rejects(load(), (error) => error.code === "network");
    await skipRetryPause();
    await pending;
  }
});

test("getDay: the API gets less time than the NASA pages", async () => {
  assert.ok(API_TIMEOUT_MS < 10_000);
  const calls = mockFetch({ api: "hang" });
  const pending = getDay("2026-11-10");
  mock.timers.tick(API_TIMEOUT_MS - 1);
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(siteCalls(calls), 0);
  mock.timers.tick(1);
  assert.equal((await pending).title, "Saturn Behind the Moon");
});

test("getRange: the NASA pages are searched for APOD posts, newest first", async () => {
  const calls = mockFetch({ api: { status: 500, body: {} } });
  await getRange("2026-10-18", "2026-11-10");
  const site = calls.find((url) => url.includes("science.nasa.gov"));
  const query = new URL(site).searchParams;
  assert.equal(query.get("search"), "APOD");
  assert.equal(query.get("orderby"), "date");
  assert.equal(query.get("order"), "desc");
});

test("getDay: when the NASA pages fail too, the slow API's timeout is what is reported", async () => {
  const calls = mockFetch({ api: "hang", siteStatus: 500 });
  const pending = assert.rejects(
    getDay("2026-11-10"),
    (error) => error.code === "timeout",
  );
  expireApi();
  await pending;
  assert.equal(siteCalls(calls), 1);
});

test("getDay: a day missing from the site is reported as not published", async () => {
  mockFetch({ api: { status: 500, body: {} }, site: [] });
  await assert.rejects(
    getDay("2026-11-11"),
    (error) => error.code === "not-published",
  );
});

test("getRange: days come from the NASA pages, limited to the asked dates", async () => {
  mockFetch({ api: { status: 500, body: {} } });
  const week = await getRange("2026-10-18", "2026-11-10");
  assert.deepEqual(
    week.map((entry) => entry.date),
    ["2026-11-10", "2026-10-28", "2026-10-18"],
  );
  assert.equal(week.some(isPlaceholderEntry), false);
  const narrow = await getRange("2026-10-20", "2026-10-30");
  assert.deepEqual(
    narrow.map((entry) => entry.date),
    ["2026-10-28"],
  );
});

test("parseApodPosts: reads an image day with text, credit and both image sizes", () => {
  const day = byDate("2026-11-10");
  assert.equal(day.kind, "image");
  assert.equal(day.title, "Saturn Behind the Moon");
  assert.match(day.explanation, /^Sometimes Saturn disappears\./);
  assert.doesNotMatch(day.explanation, /Explanation:|<|&#/);
  assert.equal(day.copyright, "Roberto Ortu");
  assert.match(
    day.imageUrl,
    /^https:\/\/assets\.science\.nasa\.gov\/.*Moonsaturn6_Ortu_2124\.jpg\?w=2048/,
  );
  assert.equal(day.imageUrl.includes("&amp;"), false);
  assert.equal(
    day.hdUrl,
    "https://assets.science.nasa.gov/content/dam/science/cds/apod/apod/2026/november/Moonsaturn6_Ortu_2124.jpg",
  );
  assert.equal(
    day.pageUrl,
    "https://science.nasa.gov/image-article/apod-2026-november-10-saturn-behind-the-moon/",
  );
});

test("parseApodPosts: older days keep their text and get a tidy credit", () => {
  const day = byDate("2024-06-01");
  assert.equal(day.title, "Stereo Helene");
  assert.match(day.explanation, /^Get out your red\/blue glasses/);
  assert.match(day.explanation, /Lagrange point\. A Lagrange point/);
  assert.equal(
    day.copyright,
    "Cassini Imaging Team, ISS, JPL, ESA, NASA; Stereo Image by Roberto Beltramini",
  );
  assert.equal(isPlaceholderEntry(day), false);
});

test("parseApodPosts: a YouTube embed becomes a video with a thumbnail and watch link", () => {
  const day = byDate("2026-10-18");
  assert.equal(day.kind, "video");
  assert.equal(day.videoUrl, "https://www.youtube.com/watch?v=DzrCEm1ZBRY");
  assert.equal(
    day.thumbnailUrl,
    "https://img.youtube.com/vi/DzrCEm1ZBRY/hqdefault.jpg",
  );
  assert.equal(day.imageUrl, day.thumbnailUrl);
  assert.equal(day.hdUrl, null);
  assert.match(day.copyright, /^NASA, ESA, & The Hubble Heritage Project/);
});

test("parseApodPosts: a hosted video file uses its poster as the thumbnail", () => {
  const day = byDate("2026-10-28");
  assert.equal(day.kind, "video");
  assert.match(day.videoUrl, /occultation\.mp4$/);
  assert.match(day.thumbnailUrl, /occultation\.jpeg/);
  assert.equal(day.copyright, "Michael Wong");
});

test("parseApodPosts: newest first, and unreadable posts are skipped", () => {
  assert.deepEqual(
    entries.map((entry) => entry.date),
    ["2026-11-10", "2026-10-28", "2026-10-18", "2024-06-01"],
  );
  assert.deepEqual(
    parseApodPosts([
      null,
      4,
      {},
      { date: "2024-06-01T00:00:00", content: { rendered: "" } },
    ]),
    [],
  );
  assert.deepEqual(parseApodPosts({ not: "a list" }), []);
});

test("parseApodPage: needs a title, and falls back to the given picture", () => {
  assert.equal(parseApodPage("<p>nothing here</p>", "2024-01-02"), null);
  assert.equal(parseApodPage("<h1>Title</h1>", "2024-01-02"), null);
  const day = parseApodPage("<h1>Title</h1>", "2024-01-02", {
    fallbackImage: "http://example.com/a.jpg",
  });
  assert.equal(day.imageUrl, "https://example.com/a.jpg");
  assert.equal(day.pageUrl, "https://apod.nasa.gov/apod/ap240102.html");
  assert.equal(parseApodPage("<h1>Title</h1>", "2024-13-45"), null);
});

const explain = (body) =>
  parseApodPage(
    `<div class="media-detail-hero"><h1>T</h1><p class="media-detail-hero__description"><strong>Explanation:</strong> ${body}</p>`,
    "2024-01-02",
    { fallbackImage: "https://example.com/a.jpg" },
  ).explanation;
// Prose of a given length, ending in a full stop.
const prose = (length) => "x".repeat(length - 1) + ".";

test("explanation: the teaser for tomorrow is cut, with either apostrophe", () => {
  const { explanation } = byDate("2026-11-10");
  assert.match(explanation, /will be in 2031.$/);
  assert.doesNotMatch(explanation, /Tomorrow/);
  assert.equal(explain("Text.<br /> <br /><b>Tomorrow's picture: </b>x"), "Text.");
  assert.equal(explain("Text.<br>Tomorrow&#8217;s Picture: x"), "Text.");
});

test("explanation: footer paragraphs are cut", () => {
  const text = prose(300);
  for (const footer of [
    'Jigsaw Galaxy: <a href="#">Astronomy Puzzle of the Day</a> <br />',
    "Your Sky Surprise: What picture did APOD feature on your birthday?",
    "Growing Gallery: Comet R3 in 2026",
  ])
    assert.equal(explain(`${text}<br /><br /> ${footer}`), text);
  assert.equal(explain(`${text}<br><br>APOD ${prose(500)}`), text);
  assert.equal(explain(`${text}<br><br>Gallery<br><br>${prose(500)}`), text);
});

test("explanation: a long second paragraph and the rest of a poem are kept", () => {
  const first = prose(300);
  const second = prose(600);
  assert.equal(
    explain(`${first}<br><br>${second}<br><br>Tomorrow&#8217;s picture: x`),
    `${first} ${second}`,
  );
  assert.equal(
    explain("Tycho! Tycho! burning bright<br><br>In the distant deep dark skies"),
    "Tycho! Tycho! burning bright In the distant deep dark skies",
  );
});

test("parseApodPost: other NASA articles are rejected", () => {
  const post = posts[0];
  const link = "https://science.nasa.gov/image-article/codex/";
  assert.equal(
    parseApodPost({ ...post, link, title: { rendered: "CODEX" } }),
    null,
  );
  // Either mark of an APOD post is enough.
  assert.ok(parseApodPost({ ...post, link }));
  assert.ok(parseApodPost({ ...post, title: { rendered: "Saturn" } }));
});

test("decodeEntities: named and numeric entities, unknown ones stay as written", () => {
  assert.equal(
    decodeEntities("A &amp; B &#8217;s &#x2019; &bogus; &#0;"),
    "A & B ’s ’ &bogus; &#0;",
  );
});

test("isPlaceholderEntry: spots the NASA Science logo stand-in", () => {
  const base = { ...byDate("2024-06-01") };
  assert.equal(isPlaceholderEntry(base), false);
  assert.equal(isPlaceholderEntry({ ...base, title: "NASA Science" }), true);
  assert.equal(
    isPlaceholderEntry({
      ...base,
      imageUrl: "https://x.test/nasa-logo@2x.png",
    }),
    true,
  );
  assert.equal(
    isPlaceholderEntry({ ...base, hdUrl: "https://x.test/nasa-logo@2x.png" }),
    true,
  );
});

test("cache: placeholders are never stored, served or loaded", () => {
  const real = byDate("2024-06-01");
  const fake = { ...real, date: "2024-06-02", title: "NASA Science" };
  const merged = mergeEntries(emptyApodCache(), [real, fake], 1000);
  assert.deepEqual(Object.keys(merged.entries), ["2024-06-01"]);

  const old = {
    version: 1,
    entries: { "2024-06-02": { entry: fake, fetchedAt: 1000 } },
  };
  assert.equal(freshEntry(old, "2024-06-02", "2026-11-10", 2000), null);
  assert.deepEqual(parseCache(old).entries, {});
});
