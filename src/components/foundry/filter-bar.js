import { h, withDefaults } from "../../core/element.js";
import { listen, warnUnless } from "../../core/events.js";
import { createValueState } from "../../core/form.js";
import { msg } from "../../core/i18n.js";
import { Disposer, defineComponent } from "../../core/lifecycle.js";
import { Button } from "../actions/button.js";
import { Tag } from "../content/tag.js";
import { Input } from "../inputs/text-field.js";
import { Popover } from "../overlays/popover.js";
import { RadioGroup } from "../selection/radio-group.js";
import { CheckboxGroup } from "../selection/segmented.js";

/**
 * @typedef {{ id: string, label: string, type?: "select"|"multiselect"|"text", options?: { value: string, label: string }[], placeholder?: string }} FilterDef
 * @typedef {{ id: string, value: string|string[] }} FilterValue
 */

const isEmpty = (v) => v == null || v === "" || (Array.isArray(v) && v.length === 0);

/**
 * A row of filter buttons. Each opens a Popover with its choices (one of a list, several, or free text); active filters show as
 * removable chips with a Clear all button. It filters nothing itself: it reports `[{ id, value }]` (only active filters, in the order of
 * `filters`) and you apply them, for example as a DataTable `predicate`. For nested and/or conditions use FilterBuilder instead.
 * @param {{ filters: FilterDef[], value?: FilterValue[], defaultValue?: FilterValue[], label?: string, className?: string,
 *   onChange?: (value: FilterValue[]) => void }} options `label` names the group (default "Filters").
 */
export function FilterBar(options) {
  const props = withDefaults({ filters: [], label: msg("Filters") }, options);
  warnUnless(Array.isArray(props.filters) && props.filters.length > 0, "FilterBar needs `filters`");
  const disposer = new Disposer();
  const state = createValueState({ value: props.value, defaultValue: props.defaultValue, fallback: [] });
  const buttons = h("div", { class: "vui-filter-bar__buttons" });
  const chips = h("div", { class: "vui-filter-bar__chips", "aria-label": msg("Active filters"), role: "group" });
  const root = h("div", { class: ["vui-filter-bar", props.className].filter(Boolean).join(" "), role: "group", "aria-label": props.label }, buttons, chips);

  const valueOf = (list, id) => list.find((f) => f.id === id)?.value;
  const describe = (def, value) => {
    if (isEmpty(value)) return "";
    const label = (v) => def.options?.find((o) => o.value === v)?.label ?? v;
    if (Array.isArray(value)) return value.length === 1 ? label(value[0]) : msg("{n} selected", { n: value.length });
    return label(value);
  };
  /** Clean a value list: known ids, non-empty values, the order of `filters`. */
  const clean = (list) => props.filters.map((def) => ({ id: def.id, value: valueOf(Array.isArray(list) ? list : [], def.id) }))
    .filter((f) => !isEmpty(f.value)).map((f) => ({ id: f.id, value: Array.isArray(f.value) ? [...f.value] : String(f.value) }));

  /** @type {Map<string, { button: any, popover: any, field: any, def: FilterDef }>} */
  const parts = new Map();
  function emit(next) {
    const value = clean(next);
    if (!state.controlled) state.set(value);
    props.onChange?.(value);
    render();
  }
  function setOne(id, value) {
    emit([...clean(state.get()).filter((f) => f.id !== id), { id, value }]);
  }

  for (const def of props.filters) {
    const type = def.type ?? "select";
    const current = valueOf(clean(state.get()), def.id);
    let field;
    let popover;
    if (type === "multiselect") {
      field = CheckboxGroup({ ariaLabel: def.label, options: def.options ?? [], defaultValue: Array.isArray(current) ? current : [],
        onChange: (values) => setOne(def.id, values) });
    } else if (type === "text") {
      field = Input({ type: "search", ariaLabel: def.label, placeholder: def.placeholder, defaultValue: typeof current === "string" ? current : "",
        onInput: (text) => setOne(def.id, text.trim()) });
      listen(disposer, field, "keydown", (event) => { if (/** @type {KeyboardEvent} */ (event).key === "Enter") popover.close(); });
    } else {
      field = RadioGroup({ ariaLabel: def.label, options: def.options ?? [], defaultValue: typeof current === "string" ? current : null,
        onChange: (value) => { setOne(def.id, value); popover.close(); } });
    }
    const button = Button({ label: def.label, variant: "outline", size: "sm", iconEnd: "chevron-down", className: "vui-filter-bar__button" });
    popover = Popover({ trigger: button, label: def.label, placement: "bottom-start", content: h("div", { class: "vui-filter-bar__panel" }, field) });
    parts.set(def.id, { button, popover, field, def });
    buttons.append(popover);
  }
  const clear = Button({ label: msg("Clear all"), variant: "ghost", size: "sm", className: "vui-filter-bar__clear", onClick: () => emit([]) });

  let tags = [];
  function render() {
    const value = clean(state.get());
    for (const tag of tags) tag.destroy();
    for (const { button, field, def } of parts.values()) {
      const v = valueOf(value, def.id);
      const text = describe(def, v);
      button.dataset.active = String(Boolean(text));
      const name = text ? `${def.label}: ${text}` : def.label;
      button.update({ label: name });
      // keep the panel's field in step when the value changed from outside (chip, Clear all, setValue)
      const fieldValue = (def.type ?? "select") === "multiselect" ? (v ?? []) : (def.type === "text" ? (v ?? "") : (v ?? null));
      if (JSON.stringify(field.getValue()) !== JSON.stringify(fieldValue)) field.setValue(fieldValue);
    }
    tags = value.map((f) => {
      const def = parts.get(f.id).def;
      return Tag({ label: `${def.label}: ${describe(def, f.value)}`, onRemove: () => {
        const next = clean(state.get()).filter((x) => x.id !== f.id);
        emit(next);
        // the chip is gone: keep focus in the bar
        (chips.querySelector(".vui-chip__remove") ?? parts.get(f.id).button).focus();
      } });
    });
    chips.replaceChildren(...tags, ...(value.length ? [clear] : []));
    chips.hidden = value.length === 0;
    root.dataset.active = String(value.length > 0);
  }
  render();
  disposer.add(() => {
    for (const tag of tags) tag.destroy();
    for (const part of parts.values()) { part.popover.destroy(); part.field.destroy(); part.button.destroy(); }
    clear.destroy();
  });

  return defineComponent(root, "filter-bar", disposer, {
    getValue: () => clean(state.get()),
    /** Replace the active filters (works in both modes; does not call onChange). */
    setValue(next) { state.set(clean(next)); render(); },
    /** Open one filter's panel. */
    open(id) { parts.get(id)?.popover.open(); },
    clear: () => emit([]),
  });
}
