/** The filter controls above the table: simple select/text filters and operator filters. */
import { msg } from "../../../core/i18n.js";
import { h } from "../../../core/element.js";
import { debounce } from "../../../core/utilities.js";
import { Input } from "../../inputs/text-field.js";
import { NativeSelect } from "../../selection/select.js";
import { OPERATORS, getValue, isEmpty } from "../data-table-model.js";

const LABELS = {
  contains: "Contains", notContains: "Does not contain", equals: "Equals", notEquals: "Does not equal", startsWith: "Starts with", endsWith: "Ends with",
  gt: "Greater than", gte: "At least", lt: "Less than", lte: "At most", between: "Between", empty: "Is empty", notEmpty: "Is not empty",
};
const DATE_LABELS = { gt: "After", lt: "Before" };
/** @param {string} op @param {string} [kind] */
export const operatorLabel = (op, kind) => msg((kind === "date" && DATE_LABELS[op]) || LABELS[op] || op);

/** Columns that get operator controls: numbers, dates, and text filters that ask for operators. */
const kindOf = (filter) => (filter.type === "number" || filter.type === "date" ? filter.type : filter.operators ? "text" : null);

export function createFilterBar(t) {
  const { props, disposer } = t;
  const bar = h("div", { "data-part": "filters", class: "vui-datatable__filters", hidden: true });
  const controls = new Map();

  const set = (key, value) => {
    const next = { ...t.slots.filters.get() };
    if (value) next[key] = value;
    else delete next[key];
    t.change("filters", next, true);
  };
  const distinct = (column) => [...new Set(props.rows.map((row) => getValue(row, column)).filter((v) => !isEmpty(v)).map(String))].sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));

  function simple(column, current) {
    let control;
    if (column.filter.type === "text") {
      const push = debounce((value) => set(column.key, value), props.searchDebounce);
      control = Input({ label: column.header, defaultValue: current, size: "sm", clearable: true, className: "vui-datatable__filter", onInput: push });
      disposer.add(() => push.cancel());
    } else control = NativeSelect({ label: column.header, size: "sm", className: "vui-datatable__filter", defaultValue: current, options: [], onChange: (value) => set(column.key, value) });
    disposer.add(() => control.destroy());
    return {
      element: control,
      sync(value) {
        const text = String(value ?? "");
        if (column.filter.type !== "text") {
          const values = column.filter.options ?? distinct(column).map((v) => ({ value: v, label: v }));
          const signature = JSON.stringify(values);
          if (control.dataset.options !== signature) {
            control.dataset.options = signature;
            control.update({ options: [{ value: "", label: msg("All") }, ...values] });
          }
        }
        if (control.getValue() !== text) control.setValue(text);
      },
    };
  }

  function operator(column, kind) {
    const ops = column.filter.operators?.length ? column.filter.operators : OPERATORS[kind];
    const type = kind === "number" ? "number" : kind === "date" ? "date" : "text";
    let state = { op: ops[0], value: "", to: "" };
    const push = debounce(() => {
      const ready = state.op === "empty" || state.op === "notEmpty" || state.value !== "" || (state.op === "between" && state.to !== "");
      const current = t.slots.filters.get()[column.key];
      if (ready) set(column.key, { ...state });
      else if (current) set(column.key, null);
    }, props.searchDebounce);
    const select = NativeSelect({ label: msg("{column} condition", { column: column.header }), hideLabel: true, size: "sm", className: "vui-datatable__op",
      options: ops.map((op) => ({ value: op, label: operatorLabel(op, kind) })), defaultValue: state.op, onChange: (op) => { state.op = op; reflect(); push(); push.flush?.(); } });
    const value = Input({ label: column.header, hideLabel: true, type, size: "sm", placeholder: msg("Value"), className: "vui-datatable__filter", onInput: (v) => { state.value = v; push(); } });
    const to = Input({ label: msg("{column} upper bound", { column: column.header }), hideLabel: true, type, size: "sm", placeholder: msg("and"), className: "vui-datatable__filter", onInput: (v) => { state.to = v; push(); } });
    function reflect() {
      value.hidden = state.op === "empty" || state.op === "notEmpty";
      to.hidden = state.op !== "between";
    }
    reflect();
    disposer.add(() => { push.cancel(); select.destroy(); value.destroy(); to.destroy(); });
    const element = h("fieldset", { class: "vui-datatable__condition" }, h("legend", { class: "vui-field__label" }, column.header), h("div", {}, select, value, to));
    return {
      element,
      sync(filter) {
        if (element.contains(document.activeElement)) return; // never overwrite what is being typed
        state = filter ? { op: filter.op, value: filter.value ?? "", to: filter.to ?? "" } : { op: state.op, value: "", to: "" };
        select.setValue(state.op);
        value.setValue(String(state.value));
        to.setValue(String(state.to));
        reflect();
      },
    };
  }

  return {
    bar,
    render() {
      const columns = props.columns.filter((c) => c.filter);
      bar.hidden = columns.length === 0;
      for (const column of columns) {
        let control = controls.get(column.key);
        const current = t.slots.filters.get()[column.key];
        if (!control) {
          const kind = kindOf(column.filter);
          control = kind ? operator(column, kind) : simple(column, String(current ?? ""));
          controls.set(column.key, control);
          bar.append(control.element);
        }
        control.sync(current);
      }
    },
  };
}
