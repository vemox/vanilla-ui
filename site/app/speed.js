import pkg from "virtual:vui-pkg";
import { Badge } from "../../src/entries/badge.js";
import { Button } from "../../src/entries/button.js";
import { Checkbox } from "../../src/entries/checkbox.js";
import { DataTable } from "../../src/entries/data-table.js";
import { Input } from "../../src/entries/input.js";
import { Select } from "../../src/entries/select.js";
import { Switch } from "../../src/entries/switch.js";
import { Tabs } from "../../src/entries/tabs.js";
import { VirtualList } from "../../src/entries/virtual-list.js";
import { benchPage, median, time } from "../docs-kit/pages/bench.js";
import { h } from "../docs-kit/dom.js";

const whole = new Intl.NumberFormat("en-US");

const OPTIONS = [{ value: "a", label: "First" }, { value: "b", label: "Second" }, { value: "c", label: "Third" }];

const COMPONENTS = [
  { id: "button", name: "Button", count: 1000, make: (i) => Button({ label: `Save ${i}` }) },
  { id: "badge", name: "Badge", count: 1000, make: (i) => Badge({ label: `New ${i}` }) },
  { id: "checkbox", name: "Checkbox", count: 1000, make: (i) => Checkbox({ label: `Row ${i}` }) },
  { id: "switch", name: "Switch", count: 500, make: (i) => Switch({ label: `Option ${i}` }) },
  { id: "input", name: "Input", count: 500, make: (i) => Input({ label: `Field ${i}` }) },
  { id: "select", name: "Select", count: 200, make: (i) => Select({ label: `Choice ${i}`, options: OPTIONS }) },
  { id: "tabs", name: "Tabs", count: 100, make: (i) => Tabs({ label: `Set ${i}`, tabs: OPTIONS.map(({ value, label }) => ({ id: value, label, content: h("p", {}, label) })) }) },
];

const settle = (node) => node.offsetHeight;

function mount({ name, count, make }, stage) {
  const host = h("div", { class: "bench-wrap" });
  stage.append(host);
  let built = [];
  const create = time(() => {
    built = Array.from({ length: count }, (_, i) => make(i));
    host.append(...built);
    settle(host);
  });
  const destroy = time(() => {
    for (const one of built) one.destroy?.();
    host.replaceChildren();
    settle(stage);
  });
  host.remove();
  return { create, each: create / count, destroy, name };
}

const STATES = ["Open", "Shipped", "Review"];
const rowsOf = (count) => Array.from({ length: count }, (_, i) => ({ id: i, name: `Order ${i}`, state: STATES[i % 3], total: (i * 7919) % 10007 }));
const COLUMNS = [
  { key: "name", header: "Name" },
  { key: "state", header: "State" },
  { key: "total", header: "Total", align: "end" },
];

function table(count, virtual, stage) {
  const rows = rowsOf(count);
  let node;
  const create = time(() => {
    node = DataTable({ label: "Orders", columns: COLUMNS, rows, searchable: true, pageSize: 50, pageSizeOptions: [50], virtual, maxHeight: virtual ? "360px" : undefined });
    stage.append(node);
    settle(node);
  });
  const step = (patch) =>
    time(() => {
      node.setState(patch);
      settle(node);
    });
  const sort = step({ sort: { key: "total", direction: "desc" } });
  const filter = step({ query: "Shipped" });
  node.setState({ query: "" });
  const page = virtual ? undefined : step({ page: 3 });
  node.destroy();
  node.remove();
  return { create, sort, filter, page };
}

function list(count, stage) {
  const items = Array.from({ length: count }, (_, i) => i);
  let node;
  const create = time(() => {
    node = VirtualList({ label: "Rows", items, height: 300, render: (i) => `Row ${i}` });
    stage.append(node);
    settle(node);
  });
  const jump = median(30, (i) => {
    node.scrollToIndex(Math.floor((count * ((i * 13) % 30)) / 30));
    settle(node);
  });
  const replace = time(() => {
    node.setItems(items.slice().reverse());
    settle(node);
  });
  node.destroy();
  node.remove();
  return { create, jump, replace };
}

function themes(count, stage) {
  const host = h("div", { class: "bench-wrap", "data-theme": "light" });
  stage.append(host);
  const built = Array.from({ length: count }, (_, i) => Button({ label: `Save ${i}` }));
  host.append(...built);
  settle(host);
  let dark = false;
  const swap = median(12, () => {
    dark = !dark;
    host.setAttribute("data-theme", dark ? "dark" : "light");
    getComputedStyle(built[count - 1]).backgroundColor;
    settle(host);
  });
  for (const one of built) one.destroy?.();
  host.remove();
  return { swap };
}

const suites = [
  {
    id: "components",
    title: "Components",
    caseLabel: "Created at once",
    note: "Create, place in the page and lay out. Then destroy every one.",
    columns: [
      { id: "create", label: "Create and place", primary: true },
      { id: "each", label: "Per component" },
      { id: "destroy", label: "Destroy" },
    ],
    warmup: ({ stage }) => mount({ count: 50, make: COMPONENTS[0].make }, stage),
    cases: COMPONENTS.map((one) => ({ id: one.id, label: `${whole.format(one.count)} × ${one.name}`, run: ({ stage }) => mount(one, stage) })),
  },
  {
    id: "table",
    title: "Data table",
    caseLabel: "Rows in the table",
    note: "Fifty rows on a page, with sorting and search over every row.",
    columns: [
      { id: "create", label: "Create", primary: true },
      { id: "sort", label: "Sort" },
      { id: "filter", label: "Search" },
      { id: "page", label: "Change page" },
    ],
    warmup: ({ stage }) => table(200, false, stage),
    cases: [1000, 10_000, 100_000].map((count) => ({ id: `table-${count}`, label: `${whole.format(count)} rows`, heavy: count > 10_000, run: ({ stage }) => table(count, false, stage) })),
  },
  {
    id: "virtual",
    title: "Virtual table",
    caseLabel: "Rows in the table",
    note: "The same table with virtual rows: one long list, only the visible rows in the page.",
    columns: [
      { id: "create", label: "Create", primary: true },
      { id: "sort", label: "Sort" },
      { id: "filter", label: "Search" },
    ],
    cases: [1000, 10_000, 100_000].map((count) => ({ id: `virtual-${count}`, label: `${whole.format(count)} rows`, heavy: count > 10_000, run: ({ stage }) => table(count, true, stage) })),
  },
  {
    id: "list",
    title: "Virtual list",
    caseLabel: "Items in the list",
    note: "Jump is the middle of thirty jumps to another place in the list.",
    columns: [
      { id: "create", label: "Create", primary: true },
      { id: "jump", label: "Jump" },
      { id: "replace", label: "Replace items" },
    ],
    cases: [10_000, 100_000, 500_000].map((count) => ({ id: `list-${count}`, label: `${whole.format(count)} items`, heavy: count > 100_000, run: ({ stage }) => list(count, stage) })),
  },
  {
    id: "theme",
    title: "Theme switch",
    caseLabel: "Buttons in the subtree",
    note: "Changes data-theme on a wrapper and waits for the new styles. Middle of twelve switches.",
    columns: [{ id: "swap", label: "Light to dark", primary: true }],
    cases: [100, 1000, 5000].map((count) => ({ id: `theme-${count}`, label: `${whole.format(count)} buttons`, heavy: count > 1000, run: ({ stage }) => themes(count, stage) })),
  },
];

const SPEC = {
  id: "ui",
  title: "Benchmark",
  lead: `Live timings for components, tables, lists and theming in ${pkg.name} ${pkg.version}, measured in this browser.`,
  headlines: [
    { case: "button", metric: "create", label: "1,000 buttons", note: "Created and laid out" },
    { case: "table-10000", metric: "sort", label: "Sort 10k rows", note: "Data table, 50 per page" },
    { case: "list-100000", metric: "jump", label: "100k list, jump", note: "Virtual list" },
    { case: "theme-1000", metric: "swap", label: "Theme switch", note: "1,000 buttons" },
  ],
  suites,
  method: [
    { title: "How it is measured", body: "Times are script, style and layout time in this page, not frame rates. A time in the accent colour fits inside one frame at 60 Hz (16.7 ms). The bar compares the tests of one tab. The quick test leaves out the biggest sizes." },
    { title: "What changes the numbers", body: "The device, the browser, its extensions and other open tabs. Run the test twice and compare two runs on the same device." },
  ],
};

export const speedGuide = { id: "speed", title: "Benchmark", lead: SPEC.lead, sections: () => [], page: (context) => benchPage(context, SPEC) };
