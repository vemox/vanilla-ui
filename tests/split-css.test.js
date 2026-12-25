import { describe, expect, it } from "vitest";
import { alternatives, ownership } from "../scripts/split-css.mjs";

describe("per-component stylesheets: who owns a rule", () => {
  it("reads :is() as the selectors it stands for, so each component keeps its share of a common rule", () => {
    expect(alternatives(":is(.vui-alert, .vui-toast) > .vui-dismiss")).toEqual([".vui-alert > .vui-dismiss", ".vui-toast > .vui-dismiss"]);
    expect(alternatives(":is(.vui-a, .vui-b > summary):hover::before")).toEqual([".vui-a:hover::before", ".vui-b > summary:hover::before"]);
    expect(alternatives(".vui-a:not(:is(.vui-b, .vui-c))")).toEqual([".vui-a:not(:is(.vui-b, .vui-c))"]);
    expect(ownership(":is(.vui-alert, .vui-toast) > .vui-dismiss").map((o) => [...o.context])).toEqual([["vui-alert"], ["vui-toast"]]);
  });
});
