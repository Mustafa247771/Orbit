import "./helpers/register-source-aliases.mjs";
import assert from "node:assert/strict";
import test from "node:test";

const { shortcutsFor } = await import(
  "../src/features/shortcuts/model/shortcutRoutes.ts"
);

test("every menu screen shows both shortcuts", () => {
  for (const path of [
    "/passes/25544",
    "/launches",
    "/spaceflight",
    "/apod",
    "/achievements",
    "/sightings",
    "/sky-finder/25544",
  ]) {
    assert.deepEqual(shortcutsFor(path), { settings: true, camera: true }, path);
  }
});

test("Profile keeps the camera only, as its App section has the same settings", () => {
  assert.deepEqual(shortcutsFor("/profile"), { settings: false, camera: true });
});

test("Community keeps Settings only, as it has its own Log sighting button", () => {
  assert.deepEqual(shortcutsFor("/community"), { settings: true, camera: false });
});

test("the globe, the auth screens and the sighting form show none", () => {
  for (const path of ["/earth", "/", "/login", "/sightings/new"]) {
    assert.deepEqual(shortcutsFor(path), { settings: false, camera: false }, path);
  }
});

test("a trailing slash does not change the answer", () => {
  assert.deepEqual(shortcutsFor("/community/"), shortcutsFor("/community"));
  assert.deepEqual(shortcutsFor("/earth/"), shortcutsFor("/earth"));
});

test("a screen that only starts with a hidden name is not hidden", () => {
  assert.deepEqual(shortcutsFor("/earthquakes"), { settings: true, camera: true });
  assert.deepEqual(shortcutsFor("/profiles"), { settings: true, camera: true });
});
