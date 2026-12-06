import { mountHook, flush } from "./helpers/hook-host.mjs";
import { mockModule } from "./helpers/mock-modules.mjs";
import assert from "node:assert/strict";
import test from "node:test";

mockModule(
  "@/core/storage/cloudDoc",
  `
export const readAccountDoc = (...args) => globalThis.apodStore.read(...args);
export const writeAccountDoc = (...args) => globalThis.apodStore.write(...args);
`,
);
const { useAccountSet } = await import("../src/viewmodels/useAccountSet.ts");
const {
  accountSetState,
  enqueueMutation,
  nextWrite,
  settleWrite,
  visibleItems,
} = await import("../src/core/storage/accountSetModel.ts");

const deferred = () => Promise.withResolvers();
const options = {
  parse: (raw) => raw ?? [],
  idOf: (item) => item.id,
  offlineNotice: "Phone only",
};

function mount(uid = "a", extra = {}) {
  return mountHook(
    (owner) => useAccountSet(owner, "apodFavorites", { ...options, ...extra }),
    [uid],
  );
}

test("uninitialized offline favorites reject changes; a retry can load an authoritative empty set", async () => {
  const writes = [];
  let initialized = false;
  globalThis.apodStore = {
    read: async () => ({ value: [], initialized, source: "cache" }),
    write: async (...args) => {
      writes.push(args);
      return { synced: true };
    },
  };
  const hook = mount();
  hook.render();
  await flush();
  let saved = hook.render();
  assert.equal(saved.loaded, true);
  assert.ok(saved.error);
  assert.equal(saved.notice, null);
  saved.add({ id: "a" });
  await flush();
  assert.deepEqual(writes, []);
  initialized = true;
  saved.retry();
  hook.render();
  await flush();
  saved = hook.render();
  assert.equal(saved.error, null);
  saved.add({ id: "a" });
  await flush();
  assert.deepEqual(writes[0][2], [{ id: "a" }]);
});

test("a failed earlier favorite never leaks into a later write, and phone-only saves show a notice", async () => {
  const first = deferred();
  const writes = [];
  globalThis.apodStore = {
    read: async () => ({ value: [], initialized: true, source: "cloud" }),
    write: async (_uid, _doc, items) => {
      writes.push(items);
      if (writes.length === 1) return first.promise;
      return { synced: false };
    },
  };
  const hook = mount();
  hook.render();
  await flush();
  const saved = hook.render();
  saved.add({ id: "a" });
  saved.add({ id: "b" });
  assert.deepEqual(hook.render().items, [{ id: "b" }, { id: "a" }]);
  first.reject(new Error("full disk and offline"));
  await flush();
  assert.deepEqual(writes, [[{ id: "a" }], [{ id: "b" }]]);
  assert.deepEqual(hook.render().items, [{ id: "b" }]);
  assert.equal(hook.render().notice, "Phone only");
});

test("switching accounts hides the previous list and ignores its delayed load", async () => {
  const old = deferred();
  globalThis.apodStore = {
    read: async (uid) =>
      uid === "a"
        ? old.promise
        : {
            value: [{ id: "b" }],
            initialized: true,
            source: "cloud",
          },
  };
  const hook = mount();
  hook.render();
  assert.deepEqual(hook.render("b").items, []);
  await flush();
  assert.deepEqual(hook.render().items, [{ id: "b" }]);
  old.resolve({ value: [{ id: "a" }], initialized: true, source: "cloud" });
  await flush();
  assert.deepEqual(hook.render().items, [{ id: "b" }]);
});

test("a capped optimistic set replays eviction after a failed save against committed favorites", () => {
  const id = (item) => item;
  let state = accountSetState(["old", "oldest"]);
  state = enqueueMutation(state, { type: "add", item: "a" });
  state = enqueueMutation(state, { type: "add", item: "b" });
  assert.deepEqual(visibleItems(state, id, 2), ["b", "a"]);
  state = settleWrite(state, false, id, 2);
  assert.deepEqual(nextWrite(state, id, 2), ["b", "old"]);
  state = settleWrite(state, true, id, 2);
  assert.deepEqual(visibleItems(state, id, 2), ["b", "old"]);
});

test("the hook applies its item cap to disk writes and toggles without duplicate favorites", async () => {
  const writes = [];
  globalThis.apodStore = {
    read: async () => ({
      value: [{ id: "old" }, { id: "oldest" }],
      initialized: true,
      source: "cloud",
    }),
    write: async (_uid, _doc, items) => {
      writes.push(items);
      return { synced: true };
    },
  };
  const hook = mount("a", { maxItems: 2 });
  hook.render();
  await flush();
  hook.render().toggle({ id: "new" });
  await flush();
  assert.deepEqual(writes.at(-1), [{ id: "new" }, { id: "old" }]);
  assert.equal(hook.render().has("new"), true);
  hook.render().toggle({ id: "new" });
  await flush();
  assert.deepEqual(writes.at(-1), [{ id: "old" }]);
  assert.equal(hook.render().has("new"), false);
});
