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
const { useDeleteAccountViewModel } =
  await import("../src/features/profile/viewmodels/useDeleteAccountViewModel.ts");

let calls;
beforeEach(() => {
  calls = [];
  globalThis.deleteAccountTest = {
    inbox: async (uid) => {
      calls.push(["inbox", uid]);
    },
    docs: async (uid) => {
      calls.push(["docs", uid]);
      return { error: null };
    },
    account: async () => {
      calls.push(["account"]);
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

test("the inbox and the saved data go first, then the account", async () => {
  const state = await submitDeletion();
  assert.deepEqual(calls, [["inbox", "me"], ["docs", "me"], ["account"]]);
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
  assert.deepEqual(calls, [["inbox", "me"], ["docs", "me"]]);
  assert.match(state.error, /account was not deleted/);
});

test("an account that cannot be deleted after the data is gone says so", async () => {
  globalThis.deleteAccountTest.account = async () => {
    calls.push(["account"]);
    throw new Error("network");
  };
  const state = await submitDeletion();
  assert.deepEqual(calls, [["inbox", "me"], ["docs", "me"], ["account"]]);
  assert.match(state.error, /saved data was removed/);
});
