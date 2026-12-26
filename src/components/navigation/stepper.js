import { h } from "../../core/element.js";
import { assertProp, listen } from "../../core/events.js";
import { msg } from "../../core/i18n.js";
import { AppIcon } from "../../core/icons.js";
import { Disposer, defineComponent } from "../../core/lifecycle.js";

/**
 * Progress through ordered steps. `current` is a 0-based index. With `onSelect`, completed steps are buttons to go back.
 * @param {{ steps: {label: string, description?: string}[], current?: number, label?: string, orientation?: "horizontal"|"vertical", onSelect?: Function, className?: string }} options
 */
export function Stepper({ steps = [], current = 0, label = msg("Progress"), orientation = "horizontal", onSelect, className } = {}) {
  steps ??= [];
  assertProp(steps.length > 0, "Stepper needs `steps`");
  const disposer = new Disposer();
  const list = h("ol", { class: "vui-stepper__list", "aria-label": label });
  const root = h("div", { class: ["vui-stepper", className], "data-orientation": orientation }, list);
  let at = 0;
  const bound = (n) => Math.max(0, Math.min(steps.length, Math.trunc(Number(n)) || 0));
  function render() {
    list.replaceChildren(...steps.map((step, i) => {
      const state = i < at ? "complete" : i === at ? "current" : "upcoming";
      const content = [
        h("span", { class: "vui-stepper__marker", "aria-hidden": "true" }, state === "complete" ? AppIcon({ name: "check" }) : String(i + 1)),
        h("span", { class: "vui-stepper__text" }, h("span", { class: "vui-stepper__label" }, step.label), step.description ? h("span", { class: "vui-stepper__description" }, step.description) : null,
          h("span", { class: "ui:sr-only" }, state === "complete" ? " (completed)" : state === "current" ? " (current step)" : " (not started)")),
      ];
      const body = onSelect && state === "complete" ? h("button", { type: "button", class: "vui-stepper__body", "data-step": String(i) }, ...content) : h("span", { class: "vui-stepper__body" }, ...content);
      return h("li", { class: "vui-stepper__step", "data-state": state, "aria-current": state === "current" ? "step" : null }, body);
    }));
  }
  const setStep = (n) => { at = bound(n); render(); };
  listen(disposer, list, "click", (event) => {
    const button = event.target.closest("[data-step]");
    if (!button) return;
    setStep(button.dataset.step);
    onSelect(at);
  });
  setStep(current);
  return defineComponent(root, "stepper", disposer, { getStep: () => at, setStep, next: () => setStep(at + 1), previous: () => setStep(at - 1) });
}
