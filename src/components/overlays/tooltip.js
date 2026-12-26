import { cx, h, uid, withDefaults } from "../../core/element.js";
import { listen, assertProp } from "../../core/events.js";
import { Disposer, defineComponent } from "../../core/lifecycle.js";
import { pushLayer } from "../../core/overlay.js";
import { createFloating } from "../../core/position.js";

// Only one tooltip may be visible at a time: showing a new one dismisses the previous one at once (instead of letting it linger through its
// grace period, which showed two tooltips while tabbing between neighbouring controls).
let current = null;

/**
 * Tooltip for a trigger element, meeting WCAG 1.4.13 (content on hover or focus):
 *  - dismissible: Escape hides it without moving focus or pointer,
 *  - hoverable: the pointer can move from the trigger onto the tooltip without it disappearing,
 *  - persistent: it stays until the pointer/focus leaves, Escape is pressed or the trigger is activated... nothing else hides it.
 * It appears on hover (after `delay`) and on keyboard focus (immediately); the trigger gets `aria-describedby`. Tooltips only
 * supplement a control's own accessible name; they are not shown on touch (no hover) and must not carry essential information.
 *
 * @param {Object} options
 * @param {HTMLElement} options.trigger @param {string|Node} options.content @param {string} [options.placement="top"]
 * @param {number} [options.delay=400] hover show delay (ms) @param {number} [options.hideDelay=120] grace period for moving onto the tooltip (ms)
 * @returns wrapper around the trigger with tip, show(), hide(), isOpen(), setContent(), destroy()
 */
export function Tooltip(options = {}) {
  const props = withDefaults({ placement: "top", delay: 400, hideDelay: 120 }, options);
  const trigger = props.trigger;
  assertProp(trigger instanceof HTMLElement, "Tooltip needs a `trigger` element");
  const disposer = new Disposer();
  const id = props.id ?? uid("tooltip");
  const tip = h("div", { id, role: "tooltip", class: cx("vui-tooltip", props.className) });
  tip.style.zIndex = "var(--vui-z-tooltip)";
  const wrapper = h("span", { class: "vui-anchor" }, trigger);
  const floating = createFloating({ anchor: trigger, floating: tip, placement: props.placement, offset: 6 });
  let showTimer = null;
  let hideTimer = null;
  let live = null;
  const over = { trigger: false, tip: false, focus: false };

  function setContent(content) {
    tip.replaceChildren(content instanceof Node ? content : document.createTextNode(String(content ?? "")));
    floating.update();
  }
  function show() {
    clearTimeout(hideTimer);
    if (live) return;
    if (current && current !== api) current.hide();
    current = api;
    live = new Disposer();
    floating.show();
    live.add(pushLayer({
      onEscape(event) {
        event.preventDefault(); // dismissible without moving focus
        hide();
      },
    }));
  }
  function hide() {
    clearTimeout(showTimer);
    clearTimeout(hideTimer);
    over.trigger = over.tip = false;
    if (!live) return;
    live.dispose();
    live = null;
    floating.hide();
    if (current === api) current = null;
  }
  function maybeHide() {
    clearTimeout(hideTimer);
    hideTimer = setTimeout(() => { if (!over.trigger && !over.tip && !over.focus) hide(); }, props.hideDelay);
  }

  const described = trigger.getAttribute("aria-describedby");
  trigger.setAttribute("aria-describedby", [described, id].filter(Boolean).join(" "));
  listen(disposer, trigger, "pointerenter", (event) => {
    if (event.pointerType === "touch") return;
    over.trigger = true;
    clearTimeout(hideTimer);
    clearTimeout(showTimer);
    showTimer = setTimeout(show, props.delay);
  });
  listen(disposer, trigger, "pointerleave", () => { over.trigger = false; clearTimeout(showTimer); maybeHide(); });
  listen(disposer, tip, "pointerenter", () => { over.tip = true; clearTimeout(hideTimer); });
  listen(disposer, tip, "pointerleave", () => { over.tip = false; maybeHide(); });
  // Show on KEYBOARD focus only (a mouse click that focuses a button should not pop a tooltip). Engines without :focus-visible throw on the
  // selector, so fall back to showing on any focus rather than never showing it.
  const keyboardFocus = () => { try { return trigger.matches(":focus-visible"); } catch { return true; } };
  listen(disposer, trigger, "focusin", () => { if (keyboardFocus()) { over.focus = true; show(); } });
  listen(disposer, trigger, "focusout", () => { over.focus = false; maybeHide(); });
  listen(disposer, trigger, "click", () => { if (!over.focus) hide(); });
  disposer.add(() => {
    clearTimeout(showTimer);
    clearTimeout(hideTimer);
    live?.dispose();
    floating.destroy();
    if (described) trigger.setAttribute("aria-describedby", described); else trigger.removeAttribute("aria-describedby");
  });

  setContent(props.content);
  wrapper.append(tip); // in the document (hidden) from the start, so aria-describedby always resolves; show() portals it
  const api = { show, hide };
  return defineComponent(wrapper, "tooltip", disposer, {
    trigger,
    tip,
    show,
    hide,
    isOpen: () => Boolean(live),
    setContent,
  });
}
