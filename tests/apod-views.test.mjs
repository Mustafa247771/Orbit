import "./helpers/register-source-aliases.mjs";
import assert from "node:assert/strict";
import test from "node:test";

const {
  cardView,
  dayView,
  heroView,
  savedText,
  storyView,
  viewerView,
  weekStripView,
} = await import("../src/features/apod/viewmodels/apodViews.ts");

const entry = {
  date: "2026-11-10",
  title: "Saturn",
  explanation: "",
  kind: "image",
  imageUrl: "https://example.com/small.jpg",
  hdUrl: "https://example.com/large.jpg",
  videoUrl: null,
  thumbnailUrl: null,
  copyright: null,
  pageUrl: "https://example.com",
};
const video = {
  ...entry,
  kind: "video",
  hdUrl: null,
  imageUrl: "https://example.com/poster.jpg",
  thumbnailUrl: "https://example.com/thumb.jpg",
};

test("days outside the archive are disabled", () => {
  assert.deepEqual(dayView("2026-12-05", "2026-12-05", "2026-12-05"), {
    date: "2026-12-05",
    label: "5",
    isToday: true,
    selected: true,
    disabled: false,
  });
  assert.equal(dayView("2026-12-06", "2026-12-05", "2026-12-05").disabled, true);
  assert.equal(dayView("1995-06-15", "1995-06-16", "2026-12-05").disabled, true);
});

test("the week strip stops at the first picture and at today", () => {
  const first = weekStripView(["1995-06-16"], "1995-06-16", "2026-12-05");
  assert.equal(first.monthTitle, "June 1995");
  assert.equal(first.previousDisabled, true);
  assert.equal(first.nextDisabled, false);
  const latest = weekStripView(["2026-12-05"], "2026-12-05", "2026-12-05");
  assert.equal(latest.previousDisabled, false);
  assert.equal(latest.nextDisabled, true);
});

test("a picture shows the small copy and opens the large one", () => {
  assert.equal(heroView(entry).imageUri, entry.imageUrl);
  assert.equal(heroView(entry).canExpand, true);
  assert.equal(heroView(entry).byline, "2026-11-10 · NASA / APOD");
  assert.equal(viewerView(entry).uri, entry.hdUrl);
  assert.equal(viewerView(entry).fallbackUri, entry.imageUrl);
});

test("a video shows its thumbnail and does not expand", () => {
  assert.equal(heroView(video).imageUri, video.thumbnailUrl);
  assert.equal(heroView(video).canExpand, false);
  assert.equal(heroView(video).isVideo, true);
  assert.equal(viewerView(video), null);
});

test("cards prefer the thumbnail, and missing text is filled in", () => {
  assert.equal(cardView(video).imageUri, video.thumbnailUrl);
  assert.equal(cardView(entry).imageUri, entry.imageUrl);
  assert.deepEqual(storyView(entry), {
    explanation: "NASA has not supplied an explanation for this discovery.",
    credit: "Credit: NASA / APOD",
  });
  assert.equal(savedText(1), "1 discovery");
  assert.equal(savedText(0), "0 discoveries");
});
