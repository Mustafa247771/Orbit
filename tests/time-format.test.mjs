import assert from "node:assert/strict";
import test from "node:test";

import {
  formatDate,
  formatDateTime,
  formatDay,
  formatMonthYear,
  formatTime,
  pad2,
  splitDuration,
} from "../src/core/time/format.ts";
import { timeAgo } from "../src/core/time/timeAgo.ts";

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

test("pad2 pads single digits only", () => {
  assert.equal(pad2(0), "00");
  assert.equal(pad2(7), "07");
  assert.equal(pad2(42), "42");
  assert.equal(pad2(123), "123");
});

test("splitDuration floors into days, hours, minutes and seconds", () => {
  assert.deepEqual(splitDuration(2 * 86_400 + 3 * 3_600 + 4 * 60 + 5.9), {
    days: 2,
    hours: 3,
    minutes: 4,
    seconds: 5,
  });
  assert.deepEqual(splitDuration(59), { days: 0, hours: 0, minutes: 0, seconds: 59 });
});

test("splitDuration treats negative and unreadable input as zero", () => {
  const zero = { days: 0, hours: 0, minutes: 0, seconds: 0 };
  assert.deepEqual(splitDuration(-30), zero);
  assert.deepEqual(splitDuration(Number.NaN), zero);
  assert.deepEqual(splitDuration(Number.POSITIVE_INFINITY), zero);
});

test("display formats use the device locale", () => {
  const at = new Date(2026, 2, 12, 21, 41).getTime();
  assert.equal(
    formatTime(at),
    new Date(at).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }),
  );
  assert.equal(
    formatDay(at),
    new Date(at).toLocaleDateString([], { weekday: "short", day: "numeric" }),
  );
  assert.match(formatDateTime(at), /12/);
  assert.match(formatMonthYear(at), /2026/);
  assert.equal(
    formatMonthYear("2026-03-12T12:00:00Z"),
    formatMonthYear(Date.parse("2026-03-12T12:00:00Z")),
  );
  assert.match(formatDate(at), /12/);
  assert.match(formatDate(at), /2026/);
});

test("timeAgo compact: floored buckets from just now to weeks", () => {
  const now = 100 * DAY;
  const ago = (ms) => timeAgo(now - ms, now, "compact");
  assert.equal(ago(30_000), "just now");
  assert.equal(ago(MINUTE), "1m");
  assert.equal(ago(5 * MINUTE + 59_000), "5m");
  assert.equal(ago(3 * HOUR), "3h");
  assert.equal(ago(2 * DAY), "2d");
  assert.equal(ago(21 * DAY), "3w");
});

test("timeAgo relative adds the ago suffix and is the default style", () => {
  const now = 100 * DAY;
  assert.equal(timeAgo(now - 5 * MINUTE, now), "5m ago");
  assert.equal(timeAgo(new Date(now - 3 * HOUR).toISOString(), now, "relative"), "3h ago");
  assert.equal(timeAgo(now - 10_000, now), "just now");
});

test("timeAgo: four weeks or older shows a short date; future reads as just now", () => {
  const stamp = new Date(2026, 2, 12, 12).getTime();
  const shortDate = new Date(stamp).toLocaleDateString([], { day: "numeric", month: "short" });
  assert.equal(timeAgo(stamp, stamp + 60 * DAY, "compact"), shortDate);
  assert.equal(timeAgo(stamp, stamp + 28 * DAY), shortDate);
  assert.equal(timeAgo(stamp + 5000, stamp, "compact"), "just now");
});

test("timeAgo returns an empty string for an unreadable timestamp", () => {
  assert.equal(timeAgo("not a date", Date.now()), "");
});
