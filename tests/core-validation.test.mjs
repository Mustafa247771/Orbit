import assert from "node:assert/strict";
import test from "node:test";

import { errorCode } from "../src/core/errors/errorCode.ts";
import { flag, isRecord } from "../src/core/validation/guards.ts";
import { lengthProblem } from "../src/core/validation/length.ts";

test("errorCode returns the string code of an error object", () => {
  assert.equal(errorCode({ code: "auth/invalid-email" }), "auth/invalid-email");
});

test("errorCode returns an empty string when there is no string code", () => {
  for (const bad of [null, undefined, "oops", 5, {}, { code: 42 }]) {
    assert.equal(errorCode(bad), "");
  }
});

test("errorCode strips only the requested namespace", () => {
  assert.equal(errorCode({ code: "firestore/unavailable" }, "firestore"), "unavailable");
  assert.equal(errorCode({ code: "unavailable" }, "firestore"), "unavailable");
  assert.equal(errorCode({ code: "auth/user-disabled" }, "firestore"), "auth/user-disabled");
});

test("isRecord accepts plain objects only", () => {
  assert.equal(isRecord({ a: 1 }), true);
  for (const value of [null, undefined, [], "x", 3, true]) assert.equal(isRecord(value), false);
});

test("flag keeps booleans and falls back for anything else", () => {
  assert.equal(flag(false, true), false);
  assert.equal(flag(true, false), true);
  for (const value of [undefined, null, "true", 1]) assert.equal(flag(value, true), true);
});

test("lengthProblem checks the trimmed length against the rule", () => {
  const rule = { min: 2, max: 5, subject: "Your name" };
  assert.equal(lengthProblem("   ", rule), "Your name cannot be empty.");
  assert.equal(lengthProblem(" a ", rule), "Your name must be at least 2 characters.");
  assert.equal(lengthProblem("abcdef", rule), "Your name must be 5 characters or fewer.");
  assert.equal(lengthProblem("  abc  ", rule), null);
  assert.equal(lengthProblem("ab", rule), null);
  assert.equal(lengthProblem("abcde", rule), null);
  assert.match(lengthProblem("", { min: 1, max: 3, subject: "A note" }), /cannot be empty/);
});
