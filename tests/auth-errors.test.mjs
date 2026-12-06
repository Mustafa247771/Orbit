import "./helpers/register-source-aliases.mjs";
import assert from "node:assert/strict";
import test from "node:test";
const { authErrorMessage, isWrongPassword } = await import(
  "../src/features/auth/model/authErrors.ts"
);

const GENERIC = "We could not complete that request. Please try again.";

test("a known Firebase code maps to its friendly message", () => {
  assert.equal(
    authErrorMessage({ code: "auth/invalid-email" }),
    "Enter a valid email address.",
  );
});

test("Google sign-in in Expo Go is explained, apart from a build that lacks it", () => {
  const expoGo = authErrorMessage({ code: "google/expo-go" });
  const missing = authErrorMessage({ code: "google/native-build-required" });
  assert.match(expoGo, /Expo Go/);
  assert.match(expoGo, /email and password/);
  assert.doesNotMatch(missing, /Expo Go/);
  assert.notEqual(expoGo, GENERIC);
  assert.notEqual(missing, GENERIC);
});

test("an unknown code falls back to the generic message", () => {
  assert.equal(authErrorMessage({ code: "auth/unheard-of" }), GENERIC);
});

test("non-object errors fall back to the generic message", () => {
  assert.equal(authErrorMessage("boom"), GENERIC);
  assert.equal(authErrorMessage(null), GENERIC);
});

test("isWrongPassword recognises both Firebase wrong-password codes only", () => {
  assert.equal(isWrongPassword({ code: "auth/invalid-credential" }), true);
  assert.equal(isWrongPassword({ code: "auth/wrong-password" }), true);
  for (const other of [{ code: "auth/user-not-found" }, new Error("x"), null, "auth/wrong-password"]) {
    assert.equal(isWrongPassword(other), false);
  }
});
