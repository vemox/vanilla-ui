import { h, uid, withDefaults, assignOptions } from "../../core/element.js";
import { listen } from "../../core/events.js";
import { msg } from "../../core/i18n.js";
import { AppIcon } from "../../core/icons.js";
import { Disposer, defineComponent } from "../../core/lifecycle.js";
import { Spinner } from "../feedback/spinner.js";

/** @typedef {{ id?: string, title: string, status?: "pending"|"running"|"done"|"error", duration?: string, body?: any, steps?: TraceStep[] }} TraceStep */

const STATUS = {
  pending: { icon: "circle", text: () => msg("Pending") },
  running: { icon: null, text: () => msg("Running") },
  done: { icon: "check", text: () => msg("Done") },
  error: { icon: "error", text: () => msg("Failed") },
};
const nodes = (value) => (value == null || value === false ? [] : (Array.isArray(value) ? value : [value]).filter((v) => v != null && v !== false)
  .map((v) => (v instanceof Node ? v : document.createTextNode(String(v)))));

/**
 * The steps an agent took (or is taking): each with a title, a status (pending, running, done, error), an optional duration, an
 * optional body and nested steps. Steps with a body or children collapse; running and failed ones start open. Status is shown by its
 * own icon shape and named in text, never by colour alone. Not a JavaScript stack trace and not a network waterfall.
 * @param {{ steps: TraceStep[], label?: string, expanded?: string[], className?: string, onToggle?: (id: string, open: boolean) => void }} options
 *   `expanded` (ids) overrides which steps start open. Ids default to their position ("0", "0.1").
 */
export function Trace(options) {
  const props = withDefaults({ steps: [], label: msg("Agent steps") }, options);
  const disposer = new Disposer();
  const id = uid("trace");
  const root = h("div", { class: ["vui-trace", props.className].filter(Boolean).join(" ") });
  /** @type {Map<string, boolean>} */
  const open = new Map((props.expanded ?? []).map((key) => [String(key), true]));
  const decided = new Set(open.keys());

  function stepRow(step, key, depth) {
    const status = STATUS[step.status] ? step.status : "pending";
    const children = Array.isArray(step.steps) ? step.steps : [];
    const body = nodes(step.body);
    const expandable = body.length > 0 || children.length > 0;
    if (!decided.has(key)) { open.set(key, status === "running" || status === "error"); decided.add(key); }
    const isOpen = expandable && open.get(key);
    const icon = h("span", { class: "vui-trace__icon", "aria-hidden": "true" }, status === "running" ? Spinner({ size: "sm", decorative: true }) : AppIcon({ name: STATUS[status].icon, size: 14 }));
    const panelId = `${id}-${key.replace(/[^\w-]/g, "_")}`;
    const title = h("span", { class: "vui-trace__title" }, step.title ?? "");
    const state = h("span", { class: "vui-trace__status" }, STATUS[status].text());
    const time = step.duration ? h("span", { class: "vui-trace__duration" }, step.duration) : null;
    const head = expandable
      ? h("button", { type: "button", class: "vui-trace__head", "aria-expanded": String(Boolean(isOpen)), "aria-controls": panelId, "data-step": key },
        AppIcon({ name: "chevron-right", size: 14, className: "vui-trace__chevron" }), icon, title, state, time)
      : h("div", { class: "vui-trace__head", "data-step": key }, h("span", { class: "vui-trace__chevron", "aria-hidden": "true" }), icon, title, state, time);
    const panel = expandable ? h("div", { id: panelId, class: "vui-trace__panel", hidden: !isOpen },
      body.length ? h("div", { class: "vui-trace__body" }, ...body) : null,
      children.length ? list(children, key, depth + 1) : null) : null;
    return h("li", { class: "vui-trace__step", "data-status": status, "data-depth": String(depth) }, head, panel);
  }
  function list(steps, prefix, depth) {
    return h("ol", { class: "vui-trace__list", role: "list", "aria-label": depth === 0 ? props.label : null },
      ...steps.map((step, i) => stepRow(step, String(step.id ?? (prefix ? `${prefix}.${i}` : String(i))), depth)));
  }
  function render() {
    const focused = root.contains(document.activeElement) ? document.activeElement.dataset?.step : null;
    root.replaceChildren(list(props.steps, "", 0));
    if (focused) root.querySelector(`[data-step="${CSS.escape(focused)}"]`)?.focus?.();
  }
  listen(disposer, root, "click", (event) => {
    const head = event.target.closest?.("button.vui-trace__head");
    if (!head) return;
    const key = head.dataset.step;
    const next = head.getAttribute("aria-expanded") !== "true";
    open.set(key, next);
    head.setAttribute("aria-expanded", String(next));
    const panel = document.getElementById(head.getAttribute("aria-controls"));
    if (panel) panel.hidden = !next;
    props.onToggle?.(key, next);
  });
  render();

  const findStep = (steps, key, prefix = "") => {
    for (let i = 0; i < steps.length; i += 1) {
      const k = String(steps[i].id ?? (prefix ? `${prefix}.${i}` : String(i)));
      if (k === key) return steps[i];
      const inner = findStep(steps[i].steps ?? [], key, k);
      if (inner) return inner;
    }
    return null;
  };
  return defineComponent(root, "trace", disposer, {
    /** Replace the steps (open/closed state is kept by id). */
    update(patch) { assignOptions(props, patch); render(); },
    /** Change one step by id, e.g. setStep("build", { status: "done", duration: "4.2 s" }). */
    setStep(key, patch) {
      const step = findStep(props.steps, String(key));
      if (!step) return false;
      Object.assign(step, patch);
      if ("status" in patch && (patch.status === "running" || patch.status === "error") && !open.get(String(key))) open.set(String(key), true);
      render();
      return true;
    },
    expandAll() { for (const head of root.querySelectorAll("button.vui-trace__head")) open.set(head.dataset.step, true); render(); },
    collapseAll() { for (const key of open.keys()) open.set(key, false); render(); },
  });
}
