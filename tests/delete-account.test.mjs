import { mountHook } from "./helpers/hook-host.mjs";
import { mockModule } from "./helpers/mock-modules.mjs";
import assert from "node:assert/strict";
import test, { beforeEach } from "node:test";

mockModule(
  "@/core/storage/cloudDoc",
  `export const deleteAccountDocs = (...args) => globalThis.deleteAccountTest.docs(...args);`,
);
mockModule(
  "@/features/community/model/FirestoreNotificationRepository",
  `export const deleteAllNotifications = (...args) => globalThis.deleteAccountTest.inbox(...args);`,
);
mockModule(
  "@/features/community/model/FirestoreCommunityRepository",
  `export const removeCommunityData = (...args) => globalThis.deleteAccountTest.community(...args);`,
);
mockModule(
  "@/features/auth/model/AuthService",
  `
export const deleteAccount = (...args) => globalThis.deleteAccountTest.account(...args);
export const reauthenticateWithGoogle = async () => true;
export const reauthenticateWithPassword = async () => {};
export const signInMethod = () => null;
`,
);
mockModule(
  "@/features/auth/viewmodels/AuthProvider",
  `export const useAuthSession = () => ({ user: { uid: "me" } });`,
);
mockModule(
  "@/features/sightings/model/LocalSightingRepository",
  `export const removeSightings = (...args) => globalThis.deleteAccountTest.journal(...args);`,
);
mockModule(
  "@/features/community/model/publishLedger",
  `export const clearLedger = (...args) => globalThis.deleteAccountTest.ledger(...args);`,
);
const { useDeleteAccountViewModel } =
  await import("../src/features/profile/viewmodels/useDeleteAccountViewModel.ts");

let calls;
beforeEach(() => {
  calls = [];
  globalThis.deleteAccountTest = {
    inbox: async (uid) => {
      calls.push(["inbox", uid]);
    },
    community: async (uid) => {
      calls.push(["community", uid]);
    },
    docs: async (uid) => {
      calls.push(["docs", uid]);
      return { error: null };
    },
    account: async () => {
      calls.push(["account"]);
    },
    journal: async (uid) => {
      calls.push(["journal", uid]);
    },
    ledger: async (uid) => {
      calls.push(["ledger", uid]);
    },
  };
});

async function submitDeletion() {
  const hook = mountHook(useDeleteAccountViewModel);
  hook.render().open();
  hook.render().changeConfirmText("DELETE");
  await hook.render().submit();
  return hook.render();
}

test("community posts that cannot be removed keep the data and the account", async () => {
  globalThis.deleteAccountTest.community = async () => {
    calls.push(["community", "me"]);
    throw new Error("offline");
  };
  const state = await submitDeletion();
  assert.deepEqual(calls, [["inbox", "me"], ["community", "me"]]);
  assert.match(state.error, /account was not deleted/);
});

test("the community and saved data go first, then the account, then the journal", async () => {
  const state = await submitDeletion();
  assert.deepEqual(calls, [
    ["inbox", "me"],
    ["community", "me"],
    ["docs", "me"],
    ["account"],
    ["journal", "me"],
    ["ledger", "me"],
  ]);
  assert.equal(state.error, null);
  assert.equal(state.busy, false);
});

test("an inbox that cannot be cleared keeps the data and the account", async () => {
  globalThis.deleteAccountTest.inbox = async () => {
    calls.push(["inbox", "me"]);
    throw Object.assign(new Error("offline"), { code: "unavailable" });
  };
  const state = await submitDeletion();
  assert.deepEqual(calls, [["inbox", "me"]]);
  assert.match(state.error, /could not remove your saved data/);
  assert.equal(state.busy, false);
});

test("saved data that cannot be removed keeps the account", async () => {
  globalThis.deleteAccountTest.docs = async () => {
    calls.push(["docs", "me"]);
    return { error: "offline" };
  };
  const state = await submitDeletion();
  assert.deepEqual(calls, [["inbox", "me"], ["community", "me"], ["docs", "me"]]);
  assert.match(state.error, /account was not deleted/);
});

test("an account that cannot be deleted after the data is gone says so", async () => {
  globalThis.deleteAccountTest.account = async () => {
    calls.push(["account"]);
    throw new Error("network");
  };
  const state = await submitDeletion();
  assert.deepEqual(calls, [["inbox", "me"], ["community", "me"], ["docs", "me"], ["account"]]);
  assert.match(state.error, /saved data was removed/);
});
