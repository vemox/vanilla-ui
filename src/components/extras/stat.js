import { h } from "../../core/element.js";
import { assertProp } from "../../core/events.js";
import { msg } from "../../core/i18n.js";
import { AppIcon } from "../../core/icons.js";
import { Disposer, defineComponent } from "../../core/lifecycle.js";

/**
 * One headline figure with an optional change. The direction is written out, not shown by colour alone.
 * @param {{ label: string, value: string|number, delta?: number, deltaText?: string, goodWhen?: "up"|"down", description?: string }} options
 */
export function Stat({ label, value, delta, deltaText, goodWhen = "up", description } = {}) {
  assertProp(label && value != null, "Stat needs `label` and `value`");
  const figure = h("p", { class: "vui-stat__value" }, String(value));
  const change = h("p", { class: "vui-stat__delta" });
  const root = h("div", { class: "vui-stat", role: "group", "aria-label": label }, h("p", { class: "vui-stat__label" }, label), figure, change,
    description ? h("p", { class: "vui-stat__desc" }, description) : null);
  function setDelta(n, text) {
    change.hidden = !Number.isFinite(n);
    if (change.hidden) return;
    const direction = n > 0 ? "up" : n < 0 ? "down" : "flat";
    change.dataset.tone = direction === "flat" ? "flat" : direction === goodWhen ? "good" : "bad";
    change.replaceChildren(AppIcon({ name: { up: "arrow-up", down: "arrow-down", flat: "minus" }[direction] }),
      h("span", { class: "ui:sr-only" }, msg({ up: "Up ", down: "Down ", flat: "Unchanged " }[direction])), text ?? String(Math.abs(n)));
  }
  setDelta(delta, deltaText);
  return defineComponent(root, "stat", new Disposer(), { setValue(next, n, text) { figure.textContent = String(next); setDelta(n, text); } });
}
