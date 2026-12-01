import "./helpers/register-source-aliases.mjs";
import assert from "node:assert/strict";
import test from "node:test";

const { decryptValue, encryptValue, secureKeyName } = await import(
  "../src/core/firebase/sessionCipher.ts"
);

const KEY = Uint8Array.from({ length: 32 }, (_, i) => i + 1);
const IV = Uint8Array.from({ length: 16 }, (_, i) => 200 - i);
const SESSION = JSON.stringify({ refreshToken: "abc.def", uid: "u-é✓" });

test("an encrypted value decrypts back to the original", () => {
  assert.equal(decryptValue(KEY, encryptValue(KEY, IV, SESSION)), SESSION);
});

test("the payload does not contain the plaintext", () => {
  assert.ok(!encryptValue(KEY, IV, SESSION).includes("refreshToken"));
});

test("different IVs give different payloads", () => {
  const other = Uint8Array.from({ length: 16 }, (_, i) => i);
  assert.notEqual(encryptValue(KEY, IV, SESSION), encryptValue(KEY, other, SESSION));
});

test("a wrong key does not reveal the plaintext", () => {
  const wrong = Uint8Array.from({ length: 32 }, (_, i) => 255 - i);
  assert.notEqual(decryptValue(wrong, encryptValue(KEY, IV, SESSION)), SESSION);
});

test("malformed or tampered payloads are rejected or changed", () => {
  const payload = encryptValue(KEY, IV, SESSION);
  assert.equal(decryptValue(KEY, ""), null);
  assert.equal(decryptValue(KEY, "not hex at all"), null);
  assert.equal(decryptValue(KEY, payload.slice(0, 32)), null);
  const flipped = payload.slice(0, -1) + (payload.endsWith("0") ? "1" : "0");
  assert.notEqual(decryptValue(KEY, flipped), SESSION);
});

test("secureKeyName only uses allowed characters and is stable", () => {
  const name = secureKeyName("firebase:authUser:AIza-key:[DEFAULT]");
  assert.match(name, /^[A-Za-z0-9._-]+$/);
  assert.equal(name, secureKeyName("firebase:authUser:AIza-key:[DEFAULT]"));
});
