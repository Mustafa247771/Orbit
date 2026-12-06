import assert from "node:assert/strict";
import test from "node:test";
import { notificationTarget } from "../src/core/notifications/notificationTarget.ts";

test("allowed hrefs map to their routes", () => {
  assert.equal(notificationTarget({ href: "/apod" }), "/apod");
  assert.equal(notificationTarget({ href: "/launches" }), "/launches");
  assert.equal(notificationTarget({ href: "/achievements" }), "/achievements");
  assert.equal(notificationTarget({ href: "/community" }), "/community");
});

test("unknown or unsafe hrefs are ignored", () => {
  for (const href of ["/profile", "/apod/", "/community/", "https://evil.test", "", 5, null]) {
    assert.equal(notificationTarget({ href }), null);
  }
});

test("a launch reminder opens that launch, and only a launch id is accepted", () => {
  const link = "/launches?id=0f2a9c1e-1b2c-4d3e-8f90-123456789abc";
  assert.equal(notificationTarget({ href: link }), link);
  for (const href of ["/launches?id=", "/launches?id=abc", `${link}&next=/profile`, `${link}/`]) {
    assert.equal(notificationTarget({ href }), null);
  }
});

test("missing or garbage data is ignored", () => {
  for (const bad of [undefined, null, "/apod", 7, [], {}, { url: "/apod" }]) {
    assert.equal(notificationTarget(bad), null);
  }
});

test("pass reminder taps open the selected satellite's passes", () => {
  assert.equal(notificationTarget({ href: "/passes/25544" }), "/passes/25544");
  assert.equal(notificationTarget({ href: "/passes/20580" }), "/passes/20580");
});

test("pass reminder routes reject invalid IDs and extra path content", () => {
  for (const href of [
    "/passes/0",
    "/passes/-1",
    "/passes/1.5",
    "/passes/25544?next=/profile",
    "/passes/25544/",
    "/passes/abc",
    "/passes/9007199254740992",
  ]) {
    assert.equal(notificationTarget({ href }), null);
  }
});
