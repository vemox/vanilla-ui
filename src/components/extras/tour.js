import { h, uid } from "../../core/element.js";
import { assertProp, listen, warnUnless } from "../../core/events.js";
import { rememberFocus } from "../../core/focus.js";
import { msg } from "../../core/i18n.js";
import { Disposer, defineComponent } from "../../core/lifecycle.js";
import { pushLayer } from "../../core/overlay.js";
import { autoUpdate, computePosition, getPortalRoot } from "../../core/position.js";

/**
 * Guided tour: a small dialog next to each target in turn. Escape or Skip ends it; focus returns to where it was.
 * @param {{ steps: {target: HTMLElement|string, title: string, body: string}[], onEnd?: (completed: boolean) => void }} options
 * @returns a hidden element with start(), next(), previous(), end()
 */
export function Tour({ steps = [], onEnd } = {}) {
  steps ??= [];
  assertProp(steps.length, "Tour needs `steps`");
  const disposer = new Disposer();
  const titleId = uid("tour");
  const bodyId = `${titleId}-body`;
  const count = h("p", { class: "vui-tour__count" });
  const title = h("h2", { id: titleId, class: "vui-tour__title" });
  const body = h("p", { id: bodyId });
  const back = h("button", { type: "button", class: "vui-affix vui-tour__button" }, msg("Back"));
  const next = h("button", { type: "button", class: "vui-affix vui-affix--primary vui-tour__button" }, msg("Next"));
  const skip = h("button", { type: "button", class: "vui-textbutton" }, msg("Skip tour"));
  const dialog = h("div", { class: "vui-popup vui-tour", "data-vui": "popup", role: "dialog", "aria-labelledby": titleId, "aria-describedby": bodyId, tabindex: "-1" }, count, title, body, h("div", { class: "vui-row" }, back, next, skip));
  let at = -1;
  let live = null;
  let target = null;
  let restore = null;
  let release = null;
  const resolve = (t) => (typeof t === "string" ? document.querySelector(t) : t);
  function place() {
    if (!target) return;
    const size = dialog.getBoundingClientRect();
    const pos = computePosition(target.getBoundingClientRect(), { width: size.width, height: size.height }, { placement: "bottom", offset: 10 });
    dialog.style.left = `${pos.x}px`;
    dialog.style.top = `${pos.y}px`;
  }
  function show(i) {
    target?.removeAttribute("data-vui-tour-target");
    live?.dispose();
    at = i;
    const step = steps[i];
    target = resolve(step.target);
    count.textContent = msg("Step {n} of {total}", { n: i + 1, total: steps.length });
    title.textContent = step.title;
    body.textContent = step.body;
    back.hidden = i === 0;
    next.textContent = msg(i === steps.length - 1 ? "Done" : "Next");
    (target ? getPortalRoot(target) : document.body).append(dialog);
    target?.setAttribute("data-vui-tour-target", "");
    target?.scrollIntoView?.({ block: "center" });
    live = new Disposer();
    if (target) autoUpdate(dialog, place, live);
    place();
    dialog.focus({ preventScroll: true });
  }
  function end(completed = false) {
    if (at < 0) return;
    at = -1;
    target?.removeAttribute("data-vui-tour-target");
    target = null;
    live?.dispose();
    release?.();
    release = null;
    dialog.remove();
    restore?.restore();
    onEnd?.(completed);
  }
  const api = {
    start() {
      if (at >= 0) return;
      restore = rememberFocus();
      release = pushLayer({ onEscape: (e) => { e.preventDefault(); end(false); } });
      show(0);
    },
    next: () => (at < 0 ? undefined : at === steps.length - 1 ? end(true) : show(at + 1)),
    previous: () => { if (at > 0) show(at - 1); },
    end: () => end(false),
    getStep: () => at,
  };
  listen(disposer, next, "click", api.next);
  listen(disposer, back, "click", api.previous);
  listen(disposer, skip, "click", () => end(false));
  disposer.add(() => end(false));
  warnUnless(steps.every((s) => s.title && s.body), "Every Tour step needs a `title` and a `body`");
  return defineComponent(h("span", { hidden: true }), "tour", disposer, api);
}
