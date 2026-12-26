import { msg } from "../../core/i18n.js";
import { h, uid, withDefaults } from "../../core/element.js";
import { listen, warnUnless } from "../../core/events.js";
import { AppIcon } from "../../core/icons.js";
import { createValueState } from "../../core/form.js";
import { Disposer, defineComponent } from "../../core/lifecycle.js";
import { OPERATORS, matchOperator } from "./data-table-model.js";
import { operatorLabel } from "./table/filters.js";

/** @typedef {{ field: string, op: string, value?: any, to?: any }} FilterRule */
/** @typedef {{ combinator: "and"|"or", rules: (FilterRule|FilterGroup)[] }} FilterGroup */
/** @typedef {{ key: string, label: string, type?: "text"|"number"|"date"|"select"|"boolean"|(string & {}), options?: (string|{ value: string, label: string })[] }} FilterField */

const UNARY = new Set(["empty", "notEmpty"]);
const CHOICE_OPS = ["equals", "notEquals", "empty", "notEmpty"];
const opsFor = (type) => (type === "select" || type === "boolean" ? CHOICE_OPS : OPERATORS[type ?? "text"] ?? OPERATORS.text);
const blank = (value) => value === undefined || value === null || value === "";
const isGroup = (node) => Array.isArray(node?.rules);
const copy = (query) => structuredClone(isGroup(query) ? query : { combinator: "and", rules: [] });

/** A rule that is still missing its value does not restrict anything. */
const complete = (rule) => UNARY.has(rule.op) || !blank(rule.value) || (rule.op === "between" && !blank(rule.to));

/**
 * Does `row` satisfy a FilterBuilder query? Unfinished conditions and empty groups are ignored.
 * @param {object} row @param {FilterGroup|null|undefined} query @param {FilterField[]} [fields]
 * @returns {boolean}
 */
export function evaluateFilter(row, query, fields = []) {
  const result = (node) => {
    if (!isGroup(node)) {
      if (!complete(node)) return null;
      const type = fields.find((field) => field.key === node.field)?.type ?? "text";
      return matchOperator(row[node.field], node, type === "number" || type === "date" ? type : "text");
    }
    const parts = node.rules.map(result).filter((part) => part !== null);
    if (!parts.length) return null;
    return node.combinator === "or" ? parts.includes(true) : !parts.includes(false);
  };
  return query ? result(query) !== false : true;
}

/**
 * Build nested AND / OR conditions over your fields. The value is plain data; test rows with `evaluateFilter`.
 * - [options] label, fields, value, defaultValue, onChange(query), maxDepth (default 3), disabled
 * @param {{ fields: FilterField[], label?: string, value?: FilterGroup, defaultValue?: FilterGroup, onChange?: (query: FilterGroup) => void,
 *   maxDepth?: number, disabled?: boolean, className?: string }} options
 */
export function FilterBuilder(options) {
  const props = withDefaults({ label: msg("Filters"), maxDepth: 3 }, options);
  warnUnless(props.fields?.length, "FilterBuilder needs `fields`");
  const fields = props.fields ?? [];
  const disposer = new Disposer();
  const state = createValueState({ value: props.value, defaultValue: props.defaultValue, fallback: { combinator: "and", rules: [] } });
  const root = h("div", { class: ["vui-filter", props.className], role: "group", "aria-label": props.label });
  const live = h("div", { class: "ui:sr-only", role: "status" });
  const body = h("div", {});
  root.append(body, live);
  let painted = "";

  const fieldOf = (key) => fields.find((field) => field.key === key) ?? fields[0];
  const newRule = () => ({ field: fields[0]?.key ?? "", op: opsFor(fields[0]?.type)[0], value: "" });
  const at = (query, path) => path.reduce((node, i) => node.rules[i], query);

  /** A change by the user; `structural` redraws, typing does not (the caret stays where it is). */
  function change(path, edit, structural, focus) {
    const next = copy(state.get());
    edit(at(next, path), next);
    if (!state.controlled) state.set(next);
    if (!structural) painted = JSON.stringify(state.get());
    props.onChange?.(copy(next));
    paint(focus);
  }

  function select(label, choices, value, onPick) {
    const node = h("select", { class: "vui-filter__select", "aria-label": label, disabled: Boolean(props.disabled) },
      choices.map((choice) => h("option", { value: choice.value }, choice.label)));
    node.value = value ?? "";
    listen(disposer, node, "change", () => onPick(node.value));
    return node;
  }

  function valueControls(rule, path) {
    if (UNARY.has(rule.op)) return [];
    const field = fieldOf(rule.field);
    const set = (key) => (value) => change(path, (node) => { node[key] = value; }, false);
    if (field.type === "select" || field.type === "boolean") {
      const choices = field.type === "boolean" ? [{ value: "true", label: msg("Yes") }, { value: "false", label: msg("No") }]
        : (field.options ?? []).map((option) => (typeof option === "string" ? { value: option, label: option } : option));
      return [select(msg("Value"), [{ value: "", label: msg("Choose…") }, ...choices], String(rule.value ?? ""), set("value"))];
    }
    const input = (key, label) => {
      const node = h("input", { type: field.type === "number" ? "number" : field.type === "date" ? "date" : "text", class: "vui-filter__input", "aria-label": label, value: rule[key] ?? "", disabled: Boolean(props.disabled) });
      listen(disposer, node, "input", () => set(key)(node.value));
      return node;
    };
    return rule.op === "between" ? [input("value", msg("From")), h("span", { class: "vui-filter__and" }, msg("and")), input("to", msg("To"))] : [input("value", msg("Value"))];
  }

  function iconButton(label, path, run) {
    const button = h("button", { type: "button", class: "vui-filter__remove", "aria-label": label, title: label, disabled: Boolean(props.disabled) }, AppIcon({ name: "close" }));
    listen(disposer, button, "click", run);
    return button;
  }

  function ruleRow(rule, path, number) {
    const field = fieldOf(rule.field);
    const parent = path.slice(0, -1);
    const row = h("li", { class: "vui-filter__rule", "data-path": path.join(".") },
      select(msg("Field of condition {number}", { number }), fields.map((f) => ({ value: f.key, label: f.label })), field.key, (key) => {
        change(path, (node) => Object.assign(node, { field: key, op: opsFor(fieldOf(key).type)[0], value: "", to: undefined }), true, `[data-path="${path.join(".")}"] select`);
      }),
      select(msg("Operator of condition {number}", { number }), opsFor(field.type).map((op) => ({ value: op, label: operatorLabel(op, field.type) })), rule.op, (op) => {
        change(path, (node) => { node.op = op; }, true, `[data-path="${path.join(".")}"] select:nth-of-type(2)`);
      }),
      ...valueControls(rule, path),
      iconButton(msg("Remove condition {number}", { number }), path, () => {
        change(parent, (group) => group.rules.splice(path.at(-1), 1), true, `[data-add="${parent.join(".")}"]`);
        live.textContent = msg("Condition removed");
      }));
    return row;
  }

  function group(node, path) {
    const key = path.join(".");
    const combinator = select(msg("Match"), [{ value: "and", label: msg("Match all of") }, { value: "or", label: msg("Match any of") }], node.combinator, (value) => change(path, (g) => { g.combinator = value; }, true, `[data-group="${key}"] select`));
    const add = h("button", { type: "button", class: "vui-filter__add", "data-add": key, disabled: Boolean(props.disabled) }, AppIcon({ name: "plus" }), msg("Add condition"));
    listen(disposer, add, "click", () => change(path, (g) => g.rules.push(newRule()), true, `[data-path="${[...path, node.rules.length].join(".")}"] select`));
    const actions = h("div", { class: "vui-filter__actions" }, add);
    if (path.length + 1 < props.maxDepth) {
      const nest = h("button", { type: "button", class: "vui-filter__add", disabled: Boolean(props.disabled) }, AppIcon({ name: "plus" }), msg("Add group"));
      listen(disposer, nest, "click", () => change(path, (g) => g.rules.push({ combinator: g.combinator === "and" ? "or" : "and", rules: [newRule()] }), true, `[data-path="${[...path, node.rules.length, 0].join(".")}"] select`));
      actions.append(nest);
    }
    const head = h("div", { class: "vui-filter__head" }, combinator);
    if (path.length) {
      head.append(iconButton(msg("Remove group"), path, () => change(path.slice(0, -1), (g) => g.rules.splice(path.at(-1), 1), true, `[data-add="${path.slice(0, -1).join(".")}"]`)));
    }
    return h("div", { class: "vui-filter__group", role: "group", "aria-label": path.length ? msg("Nested group, level {level}", { level: path.length + 1 }) : msg("Conditions"), "data-group": key, "data-combinator": node.combinator, id: uid("filter") },
      head,
      node.rules.length ? h("ul", { class: "vui-filter__rules" }, node.rules.map((child, i) => (isGroup(child) ? h("li", {}, group(child, [...path, i])) : ruleRow(child, [...path, i], i + 1)))) : h("p", { class: "vui-filter__empty" }, msg("No conditions: everything matches.")),
      actions);
  }

  function paint(focus) {
    const json = JSON.stringify(state.get());
    if (json !== painted) {
      painted = json;
      body.replaceChildren(group(state.get(), []));
    }
    if (focus) /** @type {HTMLElement|null} */ (body.querySelector(focus))?.focus();
  }
  paint();

  return defineComponent(root, "filter-builder", disposer, {
    getValue: () => copy(state.get()),
    setValue(query) { state.set(copy(query)); paint(); },
    reset() { state.set(copy(state.initial)); paint(); },
    /** Test a row against the current conditions. */
    matches: (row) => evaluateFilter(row, state.get(), fields),
  });
}
