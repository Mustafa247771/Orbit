import assert from "node:assert/strict";
import test from "node:test";

import { isPermissionBlocked } from "../src/core/errors/permissionBlocked.ts";

test("only an error that says blocked counts as blocked", () => {
  assert.equal(isPermissionBlocked(Object.assign(new Error("x"), { blocked: true })), true);
  assert.equal(isPermissionBlocked(Object.assign(new Error("x"), { blocked: false })), false);
  assert.equal(isPermissionBlocked(new Error("x")), false);
  assert.equal(isPermissionBlocked("blocked"), false);
  assert.equal(isPermissionBlocked(null), false);
});
