import { listen, warnUnless } from "../../core/events.js";
import { msg } from "../../core/i18n.js";
import { Disposer } from "../../core/lifecycle.js";
import { Button } from "../actions/button.js";
import { wrap } from "./actions-shared.js";

/**
 * Toggles fullscreen for `target` (default: the whole page). Disabled where the browser does not allow it.
 * @param {{ target?: HTMLElement, label?: string, exitLabel?: string, variant?: string, onError?: (error: unknown) => void }} options
 */
export function FullscreenButton({ target = document.documentElement, label = msg("Enter fullscreen"), exitLabel = msg("Exit fullscreen"), variant = "outline", onError } = {}) {
  warnUnless(target instanceof Element, "FullscreenButton `target` must be an element");
  const disposer = new Disposer();
  const button = Button({ label, variant, disabled: !document.fullscreenEnabled, onClick: async () => {
    try {
      if (document.fullscreenElement === target) await document.exitFullscreen();
      else await target.requestFullscreen();
    } catch (error) { onError?.(error); }
  } });
  let active = false;
  listen(disposer, document, "fullscreenchange", () => {
    const left = active && !document.fullscreenElement;
    active = document.fullscreenElement === target;
    button.update({ label: active ? exitLabel : label });
    if (left && document.activeElement === document.body) button.focus({ preventScroll: true });
  });
  disposer.add(() => button.destroy());
  return wrap("fullscreen-button", disposer, { button }, button);
}
