import assert from "node:assert/strict";
import test from "node:test";

import { enqueueByKey } from "../src/core/async/keyedQueue.ts";
import { withTimeout } from "../src/core/async/withTimeout.ts";

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

test("keyedQueue runs tasks with one key in call order, one at a time", async () => {
  const log = [];
  const task = (name, ms) => async () => {
    log.push(`start ${name}`);
    await wait(ms);
    log.push(`end ${name}`);
    return name;
  };
  const results = await Promise.all([
    enqueueByKey("a", task("first", 10)),
    enqueueByKey("a", task("second", 1)),
  ]);
  assert.deepEqual(results, ["first", "second"]);
  assert.deepEqual(log, ["start first", "end first", "start second", "end second"]);
});

test("keyedQueue: a rejected task reaches its caller and never blocks the next", async () => {
  const failing = enqueueByKey("b", async () => {
    throw new Error("boom");
  });
  const next = enqueueByKey("b", async () => "ran");
  await assert.rejects(failing, /boom/);
  assert.equal(await next, "ran");
});

test("keyedQueue: different keys do not wait for each other", async () => {
  const log = [];
  const slow = enqueueByKey("c", async () => {
    await wait(20);
    log.push("slow");
  });
  await enqueueByKey("d", async () => log.push("fast"));
  await slow;
  assert.deepEqual(log, ["fast", "slow"]);
});

test("withTimeout resolves in time and passes rejections through", async () => {
  assert.equal(await withTimeout(Promise.resolve(7), 50), 7);
  await assert.rejects(withTimeout(Promise.reject(new Error("own")), 50), /own/);
});

test("withTimeout rejects with the given code when the promise is too slow", async () => {
  await assert.rejects(withTimeout(wait(50), 5), (error) => error.code === "timeout");
  await assert.rejects(withTimeout(wait(50), 5, "slow-read"), (error) => error.code === "slow-read");
});
