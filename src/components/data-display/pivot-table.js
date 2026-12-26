import { msg } from "../../core/i18n.js";
import { h, uid, withDefaults, assignOptions } from "../../core/element.js";
import { listen, warnUnless } from "../../core/events.js";
import { AppIcon } from "../../core/icons.js";
import { Disposer, defineComponent } from "../../core/lifecycle.js";

/** @typedef {"sum"|"count"|"avg"|"min"|"max"} Aggregate */
/** @typedef {{ key: string, label?: string, aggregate?: Aggregate, format?: (value: number) => string }} PivotValue */

/** Running totals that can be merged, so that totals are right for every aggregate (also averages). */
const empty = () => ({ count: 0, sum: 0, min: Infinity, max: -Infinity, rows: 0 });
function add(total, raw) {
  total.rows += 1;
  const value = typeof raw === "number" ? raw : raw === "" || raw === null || raw === undefined ? NaN : Number(raw);
  if (!Number.isFinite(value)) return;
  total.count += 1;
  total.sum += value;
  if (value < total.min) total.min = value;
  if (value > total.max) total.max = value;
}
function read(total, aggregate) {
  if (!total || !total.rows) return null;
  if (aggregate === "count") return total.rows;
  if (!total.count) return null;
  if (aggregate === "avg") return total.sum / total.count;
  return aggregate === "min" ? total.min : aggregate === "max" ? total.max : total.sum;
}

/**
 * Cross-tabulate rows. Pure: the component below renders this.
 * @param {object[]} data @param {{ rows: string[], columns?: string[], values: PivotValue[] }} config
 * @returns {{ columns: string[][], tree: PivotNode[], totals: (number|null)[][], grand: (number|null)[] }}
 *   `columns` are the distinct column paths; a node's `cells[c][v]` is value `v` in column `c`, `total[v]` its row total.
 */
export function pivot(data, { rows, columns = [], values }) {
  const text = (value) => (value === null || value === undefined || value === "" ? msg("(blank)") : String(value));
  const compare = new Intl.Collator(undefined, { numeric: true }).compare;
  const comparePath = (a, b) => a.reduce((found, part, i) => found || compare(part, b[i]), 0);
  const paths = new Map();
  for (const item of data) {
    const path = columns.map((key) => text(item[key]));
    paths.set(path.join("\u0000"), path);
  }
  const columnPaths = [...paths.values()].sort(comparePath);
  const index = new Map(columnPaths.map((path, i) => [path.join("\u0000"), i]));
  const bucket = () => ({ cells: columnPaths.map(() => values.map(empty)), total: values.map(empty), children: new Map() });
  const root = bucket();
  for (const item of data) {
    const column = index.get(columns.map((key) => text(item[key])).join("\u0000"));
    let node = root;
    const visit = (target) => values.forEach(({ key }, v) => { add(target.cells[column][v], item[key]); add(target.total[v], item[key]); });
    visit(node);
    for (const key of rows) {
      const label = text(item[key]);
      if (!node.children.has(label)) node.children.set(label, bucket());
      node = node.children.get(label);
      visit(node);
    }
  }
  const finish = (cells) => cells.map((totals) => totals.map((total, v) => read(total, values[v].aggregate ?? "sum")));
  const nodes = (map, path) => [...map].sort((a, b) => compare(a[0], b[0])).map(([label, node]) => ({
    label,
    path: [...path, label],
    cells: finish(node.cells),
    total: node.total.map((total, v) => read(total, values[v].aggregate ?? "sum")),
    children: nodes(node.children, [...path, label]),
  }));
  return { columns: columnPaths, tree: nodes(root.children, []), totals: finish(root.cells), grand: root.total.map((total, v) => read(total, values[v].aggregate ?? "sum")) };
}
/** @typedef {{ label: string, path: string[], cells: (number|null)[][], total: (number|null)[], children: PivotNode[] }} PivotNode */

/**
 * Pivot table: groups rows by the `rows` fields, spreads them over the `columns` fields and aggregates `values`, with
 * totals and collapsible groups.
 * - [options] label, data, rows, columns, values [{ key, label, aggregate, format }], fieldLabels, totals, collapsed
 * @param {{ label: string, data?: object[], rows: string[], columns?: string[], values: PivotValue[],
 *   fieldLabels?: Record<string, string>, totals?: boolean, collapsed?: boolean, maxHeight?: string, className?: string }} options
 */
export function PivotTable(options) {
  const props = withDefaults({ data: [], rows: [], columns: [], values: [], totals: true, collapsed: false }, options);
  warnUnless(props.label, "PivotTable needs a `label`");
  const disposer = new Disposer();
  const id = uid("pivot");
  const scroll = h("div", { class: "vui-pivot", role: "region", "aria-label": props.label, tabindex: "0", style: props.maxHeight ? { maxHeight: props.maxHeight } : {} });
  const root = h("div", { class: ["vui-pivot-wrap", props.className] }, scroll);
  const closed = new Set();
  const opened = new Set();
  let model;

  const name = (key) => props.fieldLabels?.[key] ?? key;
  const title = (value) => value.label ?? name(value.key);
  const show = (number, value) => (number === null ? "—" : value.format ? value.format(number) : new Intl.NumberFormat(undefined, { maximumFractionDigits: 2 }).format(number));
  const isClosed = (key) => (props.collapsed ? !opened.has(key) : closed.has(key));

  function cells(list, total) {
    const result = list.flatMap((column) => column.map((number, v) => h("td", {}, show(number, props.values[v]))));
    if (props.totals && props.columns.length) result.push(...total.map((number, v) => h("td", { class: "vui-pivot__total" }, show(number, props.values[v]))));
    return result;
  }

  function header() {
    const many = props.values.length;
    const levels = props.columns.length;
    const rows = [];
    const corner = h("th", { scope: "col", rowspan: String(levels + (many > 1 || !levels ? 1 : 0) || 1), class: "vui-pivot__corner" }, props.rows.map(name).join(" / "));
    for (let level = 0; level < levels; level += 1) {
      const row = h("tr", {});
      if (!level) row.append(corner);
      for (let c = 0; c < model.columns.length;) {
        let span = 1;
        const prefix = model.columns[c].slice(0, level + 1).join("\u0000");
        while (model.columns[c + span]?.slice(0, level + 1).join("\u0000") === prefix) span += 1;
        row.append(h("th", { scope: span * many > 1 ? "colgroup" : "col", colspan: String(span * many) }, model.columns[c][level]));
        c += span;
      }
      if (!level && props.totals) row.append(h("th", { scope: many > 1 ? "colgroup" : "col", colspan: String(many), rowspan: String(levels), class: "vui-pivot__total" }, msg("Total")));
      rows.push(row);
    }
    if (many > 1 || !levels) {
      const row = h("tr", {});
      if (!levels) row.append(corner);
      const groups = levels ? model.columns.length + (props.totals ? 1 : 0) : 1;
      for (let i = 0; i < groups; i += 1) row.append(...props.values.map((value) => h("th", { scope: "col", class: levels && props.totals && i === groups - 1 ? "vui-pivot__total" : null }, title(value))));
      rows.push(row);
    }
    return h("thead", {}, rows);
  }

  function body() {
    const rows = [];
    const walk = (node, depth) => {
      const key = JSON.stringify(node.path);
      const shut = node.children.length > 0 && isClosed(key);
      let label = node.label;
      if (node.children.length) {
        label = h("button", { type: "button", class: "vui-pivot__toggle", "aria-expanded": String(!shut), "data-key": key }, AppIcon({ name: "chevron-down" }), node.label);
      }
      rows.push(h("tr", { "data-depth": String(depth), "data-group": node.children.length ? "" : null }, h("th", { scope: "row", style: { "--vui-depth": String(depth) } }, label), cells(node.cells, node.total)));
      if (!shut) for (const child of node.children) walk(child, depth + 1);
    };
    for (const node of model.tree) walk(node, 0);
    if (!rows.length) rows.push(h("tr", {}, h("td", { colspan: "99", class: "vui-pivot__empty" }, msg("No data"))));
    return h("tbody", {}, rows);
  }

  function render(focus) {
    const footer = props.totals && model.tree.length ? h("tfoot", {}, h("tr", {}, h("th", { scope: "row" }, msg("Total")), cells(model.totals, model.grand))) : null;
    scroll.replaceChildren(h("table", { id, class: "vui-pivot__table" }, h("caption", { class: "ui:sr-only" }, props.label), header(), body(), footer));
    if (focus) /** @type {HTMLElement|undefined} */ ([...scroll.querySelectorAll("[data-key]")].find((node) => node.getAttribute("data-key") === focus))?.focus();
  }
  function build() {
    model = pivot(props.data, props);
    render();
  }
  listen(disposer, scroll, "click", (event) => {
    const button = /** @type {HTMLElement} */ (event.target).closest("[data-key]");
    if (!button) return;
    const key = button.getAttribute("data-key");
    const set = props.collapsed ? opened : closed;
    if (set.has(key)) set.delete(key);
    else set.add(key);
    render(key);
  });
  build();

  return defineComponent(root, "pivot-table", disposer, {
    /** Change data or configuration; open and closed groups are kept. */
    update(patch) {
      assignOptions(props, patch);
      build();
    },
    getModel: () => structuredClone(model),
    expandAll() { closed.clear(); if (props.collapsed) props.collapsed = false; render(); },
    collapseAll() { props.collapsed = true; opened.clear(); render(); },
  });
}
