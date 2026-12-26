import { append, h } from "../../core/element.js";
import { assertProp } from "../../core/events.js";
import { validateForm } from "../../core/form.js";
import { msg } from "../../core/i18n.js";
import { Disposer, defineComponent } from "../../core/lifecycle.js";
import { Button } from "../actions/button.js";
import { Stepper } from "../navigation/stepper.js";

/**
 * Multi-step form. "Next" validates the form controls of the current step, then the step's own `validate` (may be async).
 * @param {{ steps: {label: string, content: any, validate?: () => boolean|Promise<boolean>}[], label?: string, finishLabel?: string, onFinish?: () => void, onStepChange?: (index: number) => void }} options
 */
export function Wizard({ steps = [], label = msg("Progress"), finishLabel = msg("Finish"), onFinish, onStepChange } = {}) {
  steps ??= [];
  assertProp(steps.length > 1, "Wizard needs at least two `steps`");
  const disposer = new Disposer();
  let at = 0;
  let busy = false;
  const stepper = Stepper({ steps: steps.map((s) => ({ label: s.label })), label });
  const panels = steps.map((step) => {
    const panel = h("div", { class: "vui-wizard__panel", role: "group", "aria-label": step.label, tabindex: "-1" });
    append(panel, step.content);
    return panel;
  });
  const back = Button({ label: msg("Back"), variant: "outline", onClick: () => go(at - 1) });
  const next = Button({ label: msg("Next"), onClick: advance });
  const root = h("div", { class: "vui-wizard" }, stepper, ...panels, h("div", { class: "vui-row" }, back, next));
  function go(index, focus = true) {
    at = Math.min(Math.max(index, 0), steps.length - 1);
    panels.forEach((p, i) => { p.hidden = i !== at; });
    stepper.setStep(at);
    back.hidden = at === 0;
    next.update({ label: at === steps.length - 1 ? finishLabel : msg("Next") });
    if (focus) panels[at].focus();
    onStepChange?.(at);
  }
  async function advance() {
    if (busy) return;
    const { valid, invalid } = validateForm(panels[at]);
    if (!valid) return invalid[0].focus?.();
    busy = true;
    next.setLoading(true);
    let ok;
    try { ok = (await steps[at].validate?.()) !== false; }
    finally { busy = false; next.setLoading(false); }
    if (!ok || root.destroyed) return;
    if (at === steps.length - 1) { stepper.setStep(steps.length); onFinish?.(); }
    else go(at + 1);
  }
  disposer.add(() => { stepper.destroy(); back.destroy(); next.destroy(); });
  go(0, false);
  return defineComponent(root, "wizard", disposer, { getStep: () => at, goTo: (i) => go(i) });
}
