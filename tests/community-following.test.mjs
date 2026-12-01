import "./helpers/register-source-aliases.mjs";
import assert from "node:assert/strict";
import test from "node:test";

const { parseFollowing } =
  await import("../src/features/community/model/following.ts");

test("following parsing drops invalid ids and duplicates", () => {
  assert.deepEqual(parseFollowing(null), []);
  assert.deepEqual(parseFollowing({}), []);
  assert.deepEqual(parseFollowing(["a", "b", "a", null, 5, "", "bad/id"]), [
    "a",
    "b",
  ]);
});
