import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { buildApiDocs } from "../scripts/api-docs.mjs";

describe("docs/API.md", () => {
  it("is in step with the source (run `npm run docs` after changing a public comment or signature)", () => {
    expect(readFileSync(resolve("docs/API.md"), "utf8")).toBe(buildApiDocs());
  });
});
