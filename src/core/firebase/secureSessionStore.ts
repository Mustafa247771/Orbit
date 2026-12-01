import AsyncStorage from "@react-native-async-storage/async-storage";
import { getRandomBytes } from "expo-crypto";
import * as SecureStore from "expo-secure-store";
import aesjs from "aes-js";

import { decryptValue, encryptValue, secureKeyName } from "./sessionCipher";

const KEY_BYTES = 32;
const IV_BYTES = 16;

const encryptedKey = (key: string) => `orbit.encrypted.${key}`;

async function store(key: string, value: string): Promise<void> {
  const secret = getRandomBytes(KEY_BYTES);
  const payload = encryptValue(secret, getRandomBytes(IV_BYTES), value);
  await SecureStore.setItemAsync(
    secureKeyName(key),
    aesjs.utils.hex.fromBytes(secret),
  );
  await AsyncStorage.setItem(encryptedKey(key), payload);
}

async function load(key: string): Promise<string | null> {
  const [secret, payload] = await Promise.all([
    SecureStore.getItemAsync(secureKeyName(key)),
    AsyncStorage.getItem(encryptedKey(key)),
  ]);
  if (!secret || !payload) return null;
  const value = decryptValue(aesjs.utils.hex.toBytes(secret), payload);
  // AES-CTR has no integrity check: a damaged payload decrypts to garbage, and
  // Firebase stores JSON, so anything that does not parse counts as no session.
  return value !== null && isJson(value) ? value : null;
}

function isJson(value: string): boolean {
  try {
    JSON.parse(value);
    return true;
  } catch {
    return false;
  }
}

// Persistence for Firebase Auth: the session is encrypted, the key lives in
// SecureStore and only ciphertext reaches AsyncStorage.
export const secureSessionStore = {
  async getItem(key: string): Promise<string | null> {
    const value = await load(key);
    if (value !== null) return value;

    const legacy = await AsyncStorage.getItem(key);
    if (legacy === null) return null;
    await store(key, legacy);
    await AsyncStorage.removeItem(key);
    return legacy;
  },

  setItem: store,

  async removeItem(key: string): Promise<void> {
    await Promise.all([
      SecureStore.deleteItemAsync(secureKeyName(key)),
      AsyncStorage.removeItem(encryptedKey(key)),
      AsyncStorage.removeItem(key),
    ]);
  },
};
