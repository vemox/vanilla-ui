import { cx, h } from "../../core/element.js";
import { assertProp, listen } from "../../core/events.js";
import { msg } from "../../core/i18n.js";
import { AppIcon } from "../../core/icons.js";
import { Disposer, defineComponent } from "../../core/lifecycle.js";

/**
 * Button for a slow action: shows a spinner while the promise runs, then a check or a failure mark. It keeps its width in every state.
 * @param {{ label: string, action: (event: Event) => unknown, loadingLabel?: string, successLabel?: string, errorLabel?: string, variant?: string, size?: string, resetAfter?: number, onError?: (error: unknown) => void }} options
 */
export function AsyncButton({ label, action, loadingLabel = msg("Working…"), successLabel = msg("Done"), errorLabel = msg("Failed"), variant = "primary", size = "md", resetAfter = 1800, onError } = {}) {
  assertProp(label, "AsyncButton needs a `label`");
  assertProp(typeof action === "function", "AsyncButton needs an `action` function");
  const disposer = new Disposer();
  const status = h("span", { role: "status", class: "ui:sr-only" });
  const face = (state, ...content) => h("span", { class: "vui-async__face", "data-face": state }, ...content);
  const button = h("button", { type: "button", class: cx("vui-btn", "vui-async"), "data-variant": variant, "data-size": size },
    face("idle", label),
    face("busy", h("span", { class: "vui-async__spinner", "aria-hidden": "true" }), loadingLabel),
    face("done", AppIcon({ name: "check" }), successLabel),
    face("failed", AppIcon({ name: "close" }), errorLabel));
  const root = h("span", { class: "vui-inline-action" }, button, status);
  let timer = null;
  let state = "idle";
  function set(next) {
    state = next;
    button.dataset.state = next;
    button.setAttribute("aria-busy", String(next === "busy"));
    button.setAttribute("aria-disabled", String(next === "busy"));
    for (const el of button.children) el.setAttribute("aria-hidden", String(el.dataset.face !== next));
  }
  async function run(event) {
    if (state === "busy") return;
    clearTimeout(timer);
    set("busy");
    status.textContent = loadingLabel;
    try {
      await action(event);
      if (root.destroyed) return;
      set("done");
      status.textContent = successLabel;
    } catch (error) {
      if (root.destroyed) return;
      set("failed");
      status.textContent = errorLabel;
      onError?.(error);
    }
    timer = setTimeout(() => { set("idle"); status.textContent = ""; }, resetAfter);
  }
  listen(disposer, button, "click", run);
  set("idle");
  disposer.add(() => clearTimeout(timer));
  return defineComponent(root, "async-button", disposer, { button, getState: () => state });
}
