import { cx, h, append, uid, withDefaults, assignOptions } from "../../core/element.js";
import { listen, warnUnless, assertProp } from "../../core/events.js";
import { createValueState } from "../../core/form.js";
import { focusAdjacent, getTabbable } from "../../core/focus.js";
import { Disposer, defineComponent } from "../../core/lifecycle.js";
import { onOutsidePress, pushLayer } from "../../core/overlay.js";
import { createFloating } from "../../core/position.js";

export const PANEL_CLASS = "vui-popup vui-popover";

/**
 * Popover: a trigger element and a floating panel (role=dialog) that is portaled to <body> (or into the open <dialog> that contains the
 * trigger), positioned beside the trigger and flipped/shifted to stay on screen.
 *
 * Behaviour: click toggles; Escape closes (through the shared overlay stack, so only the topmost overlay reacts) and focus returns to
 * the trigger; a press outside closes; Tab out of the panel closes it and continues from the trigger's place in the page (the panel
 * lives elsewhere in the DOM). Focus moves into the panel on open (`autoFocus`).
 *
 * @param {Object} options
 * @param {HTMLElement} options.trigger the element that opens it (gets aria-haspopup, aria-expanded, aria-controls)
 * @param {any} [options.content] panel content (Node, string, array or function) @param {string} [options.label] accessible name of the panel
 * @param {string} [options.placement="bottom"] side[-align], e.g. "bottom-start" @param {number} [options.offset=8] @param {boolean} [options.padded=true] false: no padding/max-width, for content that brings its own frame
 * @param {Element | { getBoundingClientRect(): DOMRect }} [options.anchor] what the panel lines up with, when that is not the trigger (a calendar button inside a field: the field)
 * @param {boolean} [options.open] controlled @param {boolean} [options.defaultOpen] uncontrolled initial state
 * @param {boolean} [options.autoFocus=true] move focus into the panel on open @param {boolean} [options.closeOnEscape=true] @param {boolean} [options.closeOnOutsidePress=true]
 * @param {(open: boolean, reason: string) => void} [options.onOpenChange] reason: "trigger" | "escape" | "outside" | "tab" | "api"
 * @returns wrapper around the trigger with panel, open(), close(), toggle(), isOpen(), setContent(), update(patch), destroy()
 */
export function Popover(options = {}) {
  const props = withDefaults({ placement: "bottom", offset: 8, padded: true, autoFocus: true, closeOnEscape: true, closeOnOutsidePress: true }, options);
  const trigger = props.trigger;
  assertProp(trigger instanceof HTMLElement, "Popover needs a `trigger` element");
  warnUnless(props.label || props.ariaLabel, "Popover without `label` has no accessible name for its panel");
  const disposer = new Disposer();
  const id = props.id ?? uid("popover");
  const state = createValueState({ value: props.open, defaultValue: props.defaultOpen, fallback: false });
  let live = null;

  const panel = h("div", { id: `${id}-panel`, role: "dialog", tabindex: "-1" });
  const wrapper = h("span", { class: "vui-anchor" }, trigger);
  const floating = createFloating({ anchor: props.anchor ?? trigger, portalContext: trigger, floating: panel, placement: props.placement, offset: props.offset, constrainHeight: true });

  trigger.setAttribute("aria-haspopup", "dialog");
  trigger.setAttribute("aria-controls", panel.id);
  trigger.setAttribute("aria-expanded", "false");

  function style() {
    panel.className = cx(PANEL_CLASS, props.className);
    panel.toggleAttribute("data-padded", props.padded !== false);
    panel.style.zIndex = "var(--vui-z-dropdown)";
    if (props.label || props.ariaLabel) panel.setAttribute("aria-label", props.label ?? props.ariaLabel);
  }
  function fill(content) {
    panel.replaceChildren();
    append(panel, typeof content === "function" ? content() : content);
  }

  function show(reason) {
    if (live) return;
    live = new Disposer();
    floating.show();
    trigger.setAttribute("aria-expanded", "true");
    live.add(pushLayer({
      onEscape(event) {
        if (!props.closeOnEscape) return;
        event.preventDefault();
        request(false, "escape");
      },
    }));
    if (props.closeOnOutsidePress) onOutsidePress(() => [panel, trigger], () => request(false, "outside"), live);
    // Tab leaving the panel: it is portaled, so the browser would continue from the end of <body>. Continue from the trigger instead.
    listen(live, panel, "keydown", (event) => {
      if (event.key !== "Tab") return;
      const items = getTabbable(panel);
      const edge = event.shiftKey ? items[0] ?? panel : items.at(-1) ?? panel;
      if (document.activeElement !== edge && !(items.length === 0 && document.activeElement === panel)) return;
      event.preventDefault();
      request(false, "tab", false);
      focusAdjacent(trigger, event.shiftKey, panel);
    });
    if (props.autoFocus && reason !== "silent") (getTabbable(panel)[0] ?? panel).focus({ preventScroll: true });
  }
  function hide(restoreFocus = true) {
    if (!live) return;
    const hadFocus = panel.contains(document.activeElement);
    live.dispose();
    live = null;
    floating.hide();
    trigger.setAttribute("aria-expanded", "false");
    if (hadFocus && restoreFocus) trigger.focus({ preventScroll: true });
  }
  /** Request a state change (user or API). Controlled mode only reports; uncontrolled applies and reports. */
  function request(next, reason, restoreFocus = true) {
    if (next === Boolean(live)) return;
    if (!state.controlled) {
      state.set(next);
      next ? show(reason) : hide(restoreFocus);
    }
    props.onOpenChange?.(next, reason);
    if (state.controlled) apply(restoreFocus);
  }
  function apply(restoreFocus = true) {
    state.get() ? show("api") : hide(restoreFocus);
  }

  listen(disposer, trigger, "click", () => request(!live, "trigger"));
  disposer.add(() => { hide(false); floating.destroy(); });

  style();
  fill(props.content);
  if (state.get()) show("silent");

  return defineComponent(wrapper, "popover", disposer, {
    trigger,
    panel,
    open: () => request(true, "api"),
    close: () => request(false, "api"),
    toggle: () => request(!live, "api"),
    isOpen: () => Boolean(live),
    setContent(content) {
      fill(content);
      floating.update();
    },
    /** Reposition (after the panel's content changed size). */
    reposition: () => floating.update(),
    /** Controlled mode: apply the app's decision. */
    setOpen(next) {
      state.set(Boolean(next));
      apply();
    },
    update(patch = {}) {
      assignOptions(props, patch);
      style();
      if ("content" in patch) fill(patch.content);
      floating.update();
    },
  });
}
