import assert from "node:assert/strict";
import test from "node:test";
import { catalogueNotice } from "../src/features/globe/model/catalogueNotice.ts";

const catalogue = (warning = null) => ({
  updatedAt: 1,
  objects: [],
  brightIds: [],
  warning,
});

test("no failure and no warning shows nothing", () => {
  assert.deepEqual(catalogueNotice({ catalogue: catalogue(), error: null }), {
    card: null,
    statusSuffix: "",
  });
  assert.deepEqual(catalogueNotice({ catalogue: null, error: null }), {
    card: null,
    statusSuffix: "",
  });
});

test("a failure without any catalogue becomes the blocking card", () => {
  assert.deepEqual(catalogueNotice({ catalogue: null, error: "Offline." }), {
    card: "Offline.",
    statusSuffix: "",
  });
});

test("a failure with cached satellites only marks the status line", () => {
  assert.deepEqual(
    catalogueNotice({ catalogue: catalogue(), error: "Offline." }),
    { card: null, statusSuffix: " · update paused" },
  );
});

test("a catalogue warning never gets the card", () => {
  assert.deepEqual(
    catalogueNotice({ catalogue: catalogue("Some are missing."), error: null }),
    { card: null, statusSuffix: " · update paused" },
  );
});
