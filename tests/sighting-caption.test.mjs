import "./helpers/register-source-aliases.mjs";
import assert from "node:assert/strict";
import test from "node:test";

const { captionProblem } =
  await import("../src/features/sightings/model/captionValidation.ts");
const { CAPTION_MAX } =
  await import("../src/features/community/model/postValidation.ts");

test("sighting captions may be empty but never longer than a community caption", () => {
  assert.equal(captionProblem(""), null);
  assert.equal(captionProblem("   "), null);
  assert.equal(captionProblem("a".repeat(CAPTION_MAX)), null);
  assert.equal(
    captionProblem("a".repeat(CAPTION_MAX + 1)),
    `The caption must be ${CAPTION_MAX} characters or fewer.`,
  );
});
