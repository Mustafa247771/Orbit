import assert from "node:assert/strict";
import { afterEach, test } from "node:test";

import { RequestError, requestJson, requestText } from "../src/core/network/requestJson.ts";

const realFetch = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = realFetch;
});

const never = () => new Promise(() => {});
const isKind = (kind, status) => (error) =>
  error instanceof RequestError && error.kind === kind && error.status === status;

test("requestJson parses a JSON body and sends the caller's options", async () => {
  let seen;
  globalThis.fetch = async (url, init) => {
    seen = { url, init };
    return new Response('{"ok":true}', { status: 200 });
  };
  assert.deepEqual(await requestJson("https://api.test/x", { method: "POST", body: "{}" }), {
    ok: true,
  });
  assert.equal(seen.url, "https://api.test/x");
  assert.equal(seen.init.method, "POST");
  assert.ok(seen.init.signal instanceof AbortSignal);
});

test("requestText returns the raw body", async () => {
  globalThis.fetch = async () => new Response("<html>", { status: 200 });
  assert.equal(await requestText("https://api.test/page"), "<html>");
});

test("an HTTP error status becomes kind http with the status", async () => {
  globalThis.fetch = async () => new Response("nope", { status: 429 });
  await assert.rejects(requestJson("https://api.test/x"), isKind("http", 429));
});

test("an unreadable JSON body is an http problem, not a connection problem", async () => {
  globalThis.fetch = async () => new Response("<html>oops", { status: 200 });
  await assert.rejects(requestJson("https://api.test/x"), isKind("http", 200));
});

test("a failed fetch becomes kind network", async () => {
  globalThis.fetch = async () => {
    throw new TypeError("Network request failed");
  };
  await assert.rejects(requestJson("https://api.test/x"), isKind("network", undefined));
});

test("the deadline covers a request that never answers", async () => {
  globalThis.fetch = never;
  await assert.rejects(requestJson("https://api.test/x", { timeoutMs: 10 }), isKind("timeout", undefined));
});

test("the deadline also covers reading a body that never finishes", async () => {
  globalThis.fetch = async () => ({ ok: true, status: 200, text: never });
  await assert.rejects(requestJson("https://api.test/x", { timeoutMs: 10 }), isKind("timeout", undefined));
});

test("a caller's own abort is passed through, not reported as a timeout", async () => {
  globalThis.fetch = never;
  const controller = new AbortController();
  const request = requestJson("https://api.test/x", { signal: controller.signal, timeoutMs: 1000 });
  controller.abort();
  await assert.rejects(request, (error) => !(error instanceof RequestError) && error.name === "AbortError");
});

test("a signal that is already aborted stops the request at once", async () => {
  globalThis.fetch = never;
  const started = Date.now();
  await assert.rejects(
    requestJson("https://api.test/x", { signal: AbortSignal.abort(), timeoutMs: 5000 }),
    (error) => error.name === "AbortError",
  );
  assert.ok(Date.now() - started < 1000);
});
