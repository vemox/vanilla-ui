import test from "node:test";
import assert from "node:assert/strict";
import { problems } from "../../changelog/sync.mjs";

test("the changelog folder follows the package version and CHANGELOG.md matches it", () => {
  assert.deepEqual(problems(), []);
});
