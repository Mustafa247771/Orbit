import aesjs from "aes-js";

const IV_HEX_LENGTH = 32;
const HEX = /^(?:[0-9a-f]{2})*$/;

export function encryptValue(
  key: Uint8Array,
  iv: Uint8Array,
  plaintext: string,
): string {
  const cipher = new aesjs.ModeOfOperation.ctr(key, new aesjs.Counter(iv));
  const encrypted = cipher.encrypt(aesjs.utils.utf8.toBytes(plaintext));
  return aesjs.utils.hex.fromBytes(iv) + aesjs.utils.hex.fromBytes(encrypted);
}

export function decryptValue(key: Uint8Array, payload: string): string | null {
  if (payload.length <= IV_HEX_LENGTH || !HEX.test(payload)) return null;

  const iv = aesjs.utils.hex.toBytes(payload.slice(0, IV_HEX_LENGTH));
  const encrypted = aesjs.utils.hex.toBytes(payload.slice(IV_HEX_LENGTH));
  const cipher = new aesjs.ModeOfOperation.ctr(key, new aesjs.Counter(iv));
  return aesjs.utils.utf8.fromBytes(cipher.decrypt(encrypted));
}

export function secureKeyName(storageKey: string): string {
  return `orbit.session.${storageKey.replace(/[^A-Za-z0-9._-]/g, "_")}`;
}
