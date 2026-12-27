import assert from "node:assert/strict";
import { relative, resolve, sep } from "node:path";
import process from "node:process";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { builtProblems, inspect, lockProblems, packageProblems, sourceProblems } from "../docs-kit/verify/boundary.mjs";

const root = resolve(process.env.REPO ?? process.cwd());
const self = relative(root, fileURLToPath(import.meta.url)).split(sep).join("/");
const built = (process.env.BUILT ?? "docs/index.html,docs/assets").split(",").filter(Boolean);
const other = {
  name: /vanilla-?charts/i,
  fingerprints: [
    { label: "chart markup", pattern: /\bcc-(?:chart|canvas|legend|head|zoom|stat|tooltip)/ },
    { label: "chart variables", pattern: /--charts-[a-z]/ },
    { label: "chart code", pattern: /\bCHART_REGISTRY\b|\bChartBase\b|\bnew\s+(?:\w+\.)?[A-Z]\w*Chart\s*\(/ },
    { label: "an alias between the repositories", pattern: /#kit-(?:ui|charts)\b/ },
  ],
};
const none = (list) => assert.deepEqual(list.slice(0, 20), [], `${list.length} findings`);

test("package.json does not name the other library", () => none(packageProblems(root, other)));
test("no lockfile holds the other library", () => none(lockProblems(root, other)));
test("the source holds no code of the other library", () => none(sourceProblems(root, other, [self, ...built])));
test("the built site holds no code of the other library", () => none(builtProblems(root, built, other)));
test("the test itself tells a link from an import", () => {
  assert.deepEqual(inspect('sibling: { label: "Vanilla Charts", href: "https://vemox.github.io/vanilla-charts/" }', other), []);
  assert.deepEqual(inspect('<a href="../vanilla-charts/">Vanilla Charts</a>', other), []);
  for (const bad of ['import { LineChart } from "@vemox/vanilla-charts";', 'await import("https://cdn.jsdelivr.net/npm/@vemox/vanilla-charts/+esm")', '<iframe src="https://vemox.github.io/vanilla-charts/">', '<link rel="stylesheet" href="../vanilla-charts/style.css">', '<img src="../vanilla-charts/shot.png">', 'const sheet = { rel: "stylesheet", href: "../vanilla-charts/dist/style.css" }', 'alias: { charts: "../vanilla-charts/src" }', ".cc-chart { color: red }", "new LineChart(el)", 'import x from "#kit-charts"']) assert.notDeepEqual(inspect(bad, other), [], bad);
  assert.deepEqual(inspect("The look comes from vanilla-charts too.", other, true), []);
  assert.notDeepEqual(inspect("![A picture](../vanilla-charts/shot.png)", other, true), []);
});
