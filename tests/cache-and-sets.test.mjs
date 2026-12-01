import assert from "node:assert/strict";
import test from "node:test";

import { cacheState } from "../src/core/cache/cacheState.ts";
import {
  accountSetState,
  applyMutation,
  enqueueMutation,
  nextWrite,
  settleWrite,
  visibleItems,
} from "../src/core/storage/accountSetModel.ts";

test("cacheState: fresh under the TTL, stale up to maxStale, expired after", () => {
  const ttl = 1000;
  assert.equal(cacheState(0, 999, ttl), "fresh");
  assert.equal(cacheState(0, 1000, ttl), "stale");
  assert.equal(cacheState(0, 5000, ttl, 5000), "stale");
  assert.equal(cacheState(0, 5001, ttl, 5000), "expired");
  assert.equal(cacheState(0, 10 ** 12, ttl), "stale");
});

test("cacheState: a timestamp from the future is stale, never fresh", () => {
  assert.equal(cacheState(2000, 1000, 5000, 100), "stale");
});

const idOf = (item) => item.id;
const a = { id: "a" };
const b = { id: "b" };

test("applyMutation adds first without duplicates and removes by id", () => {
  assert.deepEqual(applyMutation([a], { type: "add", item: b }, idOf), [b, a]);
  assert.deepEqual(applyMutation([a, b], { type: "add", item: { id: "b", v: 2 } }, idOf), [
    { id: "b", v: 2 },
    a,
  ]);
  assert.deepEqual(applyMutation([a, b], { type: "remove", id: "a" }, idOf), [b]);
});

// Mirrors the hook's writer: saves the oldest pending mutation against the
// committed list, then settles it. `results` says which saves succeed.
function drain(state, results) {
  const written = [];
  let current = state;
  for (const saved of results) {
    const items = nextWrite(current, idOf);
    if (!items) break;
    if (saved) written.push(items);
    current = settleWrite(current, saved, idOf);
  }
  return { state: current, stored: written.at(-1) ?? state.committed };
}

test("A then B with A failing: storage and screen both end with B only", () => {
  let state = accountSetState([]);
  state = enqueueMutation(state, { type: "add", item: a });
  state = enqueueMutation(state, { type: "add", item: b });
  assert.deepEqual(visibleItems(state, idOf), [b, a]);

  const { state: after, stored } = drain(state, [false, true]);
  assert.deepEqual(stored, [b]);
  assert.deepEqual(visibleItems(after, idOf), [b]);
  assert.deepEqual(after, { committed: [b], pending: [] });
});

test("a failed remove puts the item back while a later add still lands", () => {
  let state = accountSetState([a]);
  state = enqueueMutation(state, { type: "remove", id: "a" });
  state = enqueueMutation(state, { type: "add", item: b });
  assert.deepEqual(visibleItems(state, idOf), [b]);

  const { state: after, stored } = drain(state, [false, true]);
  assert.deepEqual(stored, [b, a]);
  assert.deepEqual(visibleItems(after, idOf), [b, a]);
});

test("nothing pending means nothing to write and settling is a no-op", () => {
  const state = accountSetState([a]);
  assert.equal(nextWrite(state, idOf), null);
  assert.equal(settleWrite(state, true, idOf), state);
});
