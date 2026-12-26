import { h } from "../../core/element.js";
import { assertProp, listen } from "../../core/events.js";
import { msg } from "../../core/i18n.js";
import { AppIcon } from "../../core/icons.js";
import { Disposer, defineComponent } from "../../core/lifecycle.js";
import { Button } from "../actions/button.js";

/**
 * Floating bar of bulk actions that appears while something is selected.
 * @param {{ actions: {label: string, onSelect: () => void, variant?: string}[], onClear?: () => void, label?: string, fixed?: boolean }} options
 */
export function SelectionBar({ actions = [], onClear, label = msg("Selection actions"), fixed = true } = {}) {
  actions ??= [];
  assertProp(actions.length, "SelectionBar needs `actions`");
  const disposer = new Disposer();
  const count = h("span", { class: "vui-selectionbar__count", role: "status" });
  const buttons = actions.map((a) => Button({ label: a.label, size: "sm", variant: a.variant ?? "outline", onClick: () => a.onSelect() }));
  const clear = h("button", { type: "button", class: "vui-dismiss", "aria-label": msg("Clear selection") }, AppIcon({ name: "close" }));
  const bar = h("div", { class: "vui-selectionbar__bar", role: "toolbar", "aria-label": label, hidden: true }, ...buttons, clear);
  const root = h("div", { class: "vui-selectionbar", "data-fixed": String(fixed) }, count, bar);
  function setCount(n) {
    bar.hidden = n <= 0;
    root.toggleAttribute("data-open", n > 0);
    count.textContent = n > 0 ? msg("{n} selected", { n }) : "";
  }
  listen(disposer, clear, "click", () => { setCount(0); onClear?.(); });
  setCount(0);
  disposer.add(() => buttons.forEach((b) => b.destroy()));
  return defineComponent(root, "selection-bar", disposer, { setCount });
}
