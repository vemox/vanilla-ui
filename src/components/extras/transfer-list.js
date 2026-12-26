import { h, withDefaults } from "../../core/element.js";
import { assertProp, listen } from "../../core/events.js";
import { msg } from "../../core/i18n.js";
import { AppIcon } from "../../core/icons.js";
import { Disposer } from "../../core/lifecycle.js";
import { formControl } from "../inputs/form-control.js";
import { ListBox } from "./list-box.js";
import { group } from "./pickers-shared.js";

/**
 * Move items between "available" and "chosen" lists. The value is the array of chosen option values.
 * @param {{ label: string, options: {value: string, label: string}[], value?: string[], defaultValue?: string[], name?: string, availableLabel?: string, chosenLabel?: string, onChange?: Function }} options
 */
export function TransferList(options = {}) {
  const props = withDefaults({ options: [], availableLabel: msg("Available"), chosenLabel: msg("Chosen") }, options);
  assertProp(props.label, "TransferList needs a `label`");
  const disposer = new Disposer();
  const left = ListBox({ label: props.availableLabel, multiple: true });
  const right = ListBox({ label: props.chosenLabel, multiple: true });
  const button = (icon, label) => h("button", { type: "button", class: "vui-affix", "aria-label": label, title: label }, AppIcon({ name: icon }));
  const add = button("arrow-right", msg("Add selected"));
  const remove = button("arrow-left", msg("Remove selected"));
  const hidden = h("span", { hidden: true });
  const status = h("p", { role: "status", class: "ui:sr-only" });
  const { root, messages } = group(props, "transfer", "vui-transfer", h("div", { class: "vui-transfer__row" }, left, h("div", { class: "vui-transfer__buttons" }, add, remove), right), hidden, status);
  const coerce = (v) => [...(Array.isArray(v) ? v : [])];
  const form = formControl({ props, name: "transfer-list", root, control: left.control, disposer, messages, fallback: [], coerce,
    render: (value) => {
      const chosen = new Set(value);
      left.setOptions(props.options.filter((o) => !chosen.has(o.value)));
      right.setOptions(value.map((v) => props.options.find((o) => o.value === v)).filter(Boolean));
      left.setValue([]);
      right.setValue([]);
      hidden.replaceChildren(...(props.name ? value.map((v) => h("input", { type: "hidden", name: props.name, value: v })) : []));
    } });
  const move = (from, adding, event) => {
    const picked = from.getValue();
    if (!picked.length) { status.textContent = msg("Select at least one item first."); return; }
    form.commit(adding ? [...form.get(), ...picked] : form.get().filter((v) => !picked.includes(v)), event);
    status.textContent = `${picked.length} ${adding ? "added" : "removed"}.`;
    (adding ? right : left).control.focus();
  };
  listen(disposer, add, "click", (e) => move(left, true, e));
  listen(disposer, remove, "click", (e) => move(right, false, e));
  disposer.add(() => { left.destroy(); right.destroy(); });
  return form.element;
}
