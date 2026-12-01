import { registerHooks } from "node:module";

import "./register-source-aliases.mjs";

// Replaces native-only packages with small ES modules for node:test. Register
// mocks first, then load the code under test with `await import(...)`: static
// imports are resolved before any hook can run.
const mocks = new Map();

registerHooks({
  resolve(specifier, context, nextResolve) {
    const source = mocks.get(specifier);
    if (source === undefined) return nextResolve(specifier, context);
    return {
      shortCircuit: true,
      url: `data:text/javascript,${encodeURIComponent(source)}`,
    };
  },
});

/** Every later import of `specifier` loads `source` (ES module text) instead. */
export function mockModule(specifier, source) {
  mocks.set(specifier, source);
}

/** An in-memory AsyncStorage; returns the Map that backs it. */
export function mockAsyncStorage() {
  const values = new Map();
  globalThis.__orbitAsyncStorage = values;
  mockModule(
    "@react-native-async-storage/async-storage",
    `const values = globalThis.__orbitAsyncStorage;
export default {
  getItem: async (key) => values.get(key) ?? null,
  setItem: async (key, value) => { values.set(key, value); },
  removeItem: async (key) => { values.delete(key); },
};`,
  );
  return values;
}
