import { h, uid } from "../../core/element.js";
import { assertProp, listen } from "../../core/events.js";
import { msg } from "../../core/i18n.js";
import { Disposer, defineComponent } from "../../core/lifecycle.js";

/**
 * Button that has to be held down, for actions that are hard to undo. Works with a pointer, Space or Enter.
 * Assistive technology that can only "click" confirms by activating it twice.
 * @param {{ label: string, onConfirm: () => void, duration?: number, variant?: string, hint?: string }} options
 */
export function HoldButton({ label, onConfirm, duration = 1200, variant = "destructive", hint = msg("Press and hold to confirm") } = {}) {
  assertProp(label, "HoldButton needs a `label`");
  const disposer = new Disposer();
  const text = h("span", { class: "vui-hold__label" }, label);
  const hintId = uid("hold");
  const button = h("button", { type: "button", class: "vui-btn vui-hold", "data-variant": variant, "data-size": "md", "aria-describedby": hintId }, h("span", { class: "vui-hold__fill", "aria-hidden": "true" }), text);
  const status = h("span", { role: "status", class: "ui:sr-only" });
  const root = h("span", { class: "vui-inline-action" }, button, h("span", { id: hintId, class: "vui-hold__hint" }, hint), status);
  button.style.setProperty("--vui-hold-duration", `${duration}ms`);
  let timer = null;
  let armed = null;
  let pressed = false; // a real press happened, so the click that follows it is not an assistive-technology click
  function disarm() {
    clearTimeout(armed);
    armed = null;
    text.textContent = label;
  }
  function confirm() {
    disarm();
    status.textContent = msg("{label}: confirmed", { label });
    onConfirm?.();
  }
  function start() {
    if (timer || button.disabled) return;
    pressed = true;
    status.textContent = "";
    button.setAttribute("data-holding", "");
    timer = setTimeout(() => { timer = null; button.removeAttribute("data-holding"); confirm(); }, duration);
  }
  function cancel() {
    clearTimeout(timer);
    timer = null;
    button.removeAttribute("data-holding");
  }
  listen(disposer, button, "pointerdown", (event) => { if (event.button === 0) start(); });
  for (const type of ["pointerup", "pointerleave", "pointercancel", "blur"]) listen(disposer, button, type, cancel);
  listen(disposer, button, "keydown", (event) => {
    if (event.key !== " " && event.key !== "Enter") return;
    event.preventDefault();
    if (!event.repeat) start();
  });
  listen(disposer, button, "keyup", (event) => { if (event.key === " " || event.key === "Enter") { event.preventDefault(); cancel(); } });
  listen(disposer, button, "contextmenu", (event) => event.preventDefault()); // long press on touch
  listen(disposer, button, "click", (event) => {
    if (pressed || event.detail > 0) { pressed = false; return; }
    if (armed) return confirm();
    text.textContent = msg("Activate again to confirm");
    status.textContent = msg("Activate again to confirm");
    armed = setTimeout(disarm, 5000);
  });
  disposer.add(() => { clearTimeout(timer); clearTimeout(armed); });
  return defineComponent(root, "hold-button", disposer, { button });
}
