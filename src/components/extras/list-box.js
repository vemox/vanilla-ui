import { h, uid, withDefaults } from "../../core/element.js";
import { keepNativeMenuOff, listen, warnUnless } from "../../core/events.js";
import { Disposer } from "../../core/lifecycle.js";
import { normalizeText } from "../data-display/data-table-model.js";
import { createField } from "../inputs/field.js";
import { formControl } from "../inputs/form-control.js";

/**
 * Always-visible list of options (ARIA listbox). Arrows move, Home/End jump, typing searches, Space/Enter select.
 * The value is a string, or an array with `multiple`.
 * @param {{ label: string, options: {value: string, label: string, disabled?: boolean}[], multiple?: boolean, value?: any, defaultValue?: any, name?: string, required?: boolean, onChange?: Function }} options
 */
export function ListBox(options = {}) {
  const props = withDefaults({ options: [], multiple: false }, options);
  warnUnless(props.label || props.ariaLabel, "ListBox without `label` or `ariaLabel` has no accessible name");
  const disposer = new Disposer();
  const id = props.id ?? uid("listbox");
  const field = createField({ id, label: props.label, required: props.required, hideLabel: props.hideLabel, description: props.description, className: props.className });
  const labelId = `${id}-label`;
  field.labelEl.id = labelId;
  const list = h("ul", { id, role: "listbox", tabindex: "0", class: "vui-listbox vui-listbox--static", "aria-labelledby": props.label ? labelId : null,
    "aria-label": props.label ? null : props.ariaLabel, "aria-multiselectable": props.multiple ? "true" : null });
  keepNativeMenuOff(disposer, list);
  const hidden = h("span", { hidden: true });
  field.root.append(field.labelEl, list, hidden, field.descEl, field.errEl);
  field.bind(list);
  let items = props.options;
  let active = -1;
  let nodes = [];
  const enabled = () => items.map((o, i) => (o.disabled ? -1 : i)).filter((i) => i >= 0);
  const selected = () => (props.multiple ? form.get() : form.get() ? [form.get()] : []);
  function paint(value) {
    const set = new Set(props.multiple ? value : [value]);
    nodes.forEach((node, i) => node.setAttribute("aria-selected", String(set.has(items[i].value))));
    hidden.replaceChildren(...(props.name ? [...set].filter(Boolean).map((v) => h("input", { type: "hidden", name: props.name, value: v })) : []));
  }
  function build() {
    list.replaceChildren(...items.map((o, i) => h("li", { id: `${id}-o${i}`, role: "option", class: "vui-option", "aria-disabled": o.disabled ? "true" : null, "data-index": String(i) },
      h("span", {}, o.label), h("span", { class: "vui-option__check", "aria-hidden": "true" }))));
    nodes = [...list.children];
  }
  function highlight(i) {
    active = i;
    nodes.forEach((node, n) => node.setAttribute("data-active", String(n === i)));
    if (i >= 0) { list.setAttribute("aria-activedescendant", nodes[i].id); nodes[i].scrollIntoView?.({ block: "nearest" }); }
    else list.removeAttribute("aria-activedescendant");
  }
  build();
  const coerce = (v) => (props.multiple ? [...(Array.isArray(v) ? v : [])] : String(v ?? ""));
  const form = formControl({ props, name: "list-box", root: field.root, control: list, disposer, messages: field, fallback: props.multiple ? [] : "", coerce, render: paint,
    api: { setOptions(next) { items = next; build(); active = -1; list.removeAttribute("aria-activedescendant"); paint(form.get()); } } });
  function choose(i, event) {
    const option = items[i];
    if (!option || option.disabled || props.disabled) return;
    if (!props.multiple) return void form.commit(option.value, event);
    const set = new Set(selected());
    if (set.has(option.value)) set.delete(option.value); else set.add(option.value);
    form.commit(items.map((o) => o.value).filter((v) => set.has(v)), event);
  }
  let typed = "";
  let timer = null;
  disposer.add(() => clearTimeout(timer));
  listen(disposer, list, "focus", () => { if (active < 0) highlight(items.findIndex((o) => selected().includes(o.value)) >= 0 ? items.findIndex((o) => selected().includes(o.value)) : enabled()[0] ?? -1); });
  listen(disposer, list, "click", (event) => {
    const li = event.target.closest("[data-index]");
    if (!li) return;
    highlight(Number(li.dataset.index));
    choose(active, event);
  });
  listen(disposer, list, "keydown", (event) => {
    const order = enabled();
    const at = order.indexOf(active);
    let next;
    if (event.key === "ArrowDown") next = order[Math.min(at + 1, order.length - 1)];
    else if (event.key === "ArrowUp") next = order[Math.max(at - 1, 0)];
    else if (event.key === "Home") next = order[0];
    else if (event.key === "End") next = order.at(-1);
    else if (event.key === " " || event.key === "Enter") { event.preventDefault(); return choose(active, event); }
    else if (props.multiple && event.key.toLowerCase() === "a" && (event.ctrlKey || event.metaKey)) { event.preventDefault(); return void form.commit(order.map((i) => items[i].value), event); }
    else if (event.key.length === 1 && !event.ctrlKey && !event.metaKey) {
      typed += normalizeText(event.key);
      clearTimeout(timer);
      timer = setTimeout(() => { typed = ""; }, 500);
      next = order.find((i) => normalizeText(items[i].label).startsWith(typed));
      if (next === undefined) return;
    } else return;
    event.preventDefault();
    if (next !== undefined) { highlight(next); if (!props.multiple) choose(next, event); }
  });
  return form.element;
}
