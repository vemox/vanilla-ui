import { append, cx, h, uid, withDefaults, assignOptions } from "../../core/element.js";
import { assertProp, listen } from "../../core/events.js";
import { createValueState } from "../../core/form.js";
import { rovingTabindex } from "../../core/keyboard.js";
import { Disposer, defineComponent } from "../../core/lifecycle.js";
import { areAnimationsEnabled } from "../../animation/animate-children.js";

/**
 * Accordion: headings containing native buttons (aria-expanded / aria-controls) and region panels (aria-labelledby).
 * Headers stay in the normal Tab order; Arrow Up/Down, Home and End additionally move between headers. Opening and closing animates
 * the height unless animations are disabled or the user prefers reduced motion (then it toggles instantly).
 *
 * @param {Object} options
 * @param {{ id: string, title: string, content?: any, disabled?: boolean }[]} options.items ids must be unique strings
 * @param {"single"|"multiple"} [options.type="single"] @param {boolean} [options.collapsible=true] single mode only: allow closing the open item
 * @param {string[]} [options.value] controlled open ids @param {string[]} [options.defaultValue] uncontrolled open ids
 * @param {2|3|4|5|6} [options.headingLevel=3] @param {(open: string[], event: Event) => void} [options.onChange] @param {string} [options.className]
 * @returns with getValue(), setValue(ids), toggle(id), update(patch), destroy()
 */
export function Accordion(options = {}) {
  const props = withDefaults({ items: [], type: "single", collapsible: true, headingLevel: 3 }, options);
  const disposer = new Disposer();
  const base = props.id ?? uid("accordion");
  const state = createValueState({ value: props.value, defaultValue: props.defaultValue, fallback: [] });
  const running = new Map();
  const mounted = new Set();
  // w-full: a flex-item parent (row direction) would otherwise shrink the accordion to its widest title
  const root = h("div", { class: cx("vui-accordion", props.className) });
  const headers = () => [...root.querySelectorAll("button[data-item]")];
  const itemOf = (id) => root.querySelector(`[data-item-root="${id}"]`);
  const openIds = () => (props.type === "single" ? state.get().slice(0, 1) : state.get());

  function build() {
    const ids = props.items.map((i) => i.id);
    assertProp(ids.every((id) => typeof id === "string") && new Set(ids).size === ids.length, "accordion item ids must be unique strings");
    mounted.clear();
    root.replaceChildren(...props.items.map((item) => {
      const button = h("button", { type: "button", id: `${base}-header-${item.id}`, "aria-expanded": "false", "aria-controls": `${base}-panel-${item.id}`, "data-item": item.id, class: "vui-accordion__header" },
        h("span", {}, item.title), h("span", { "aria-hidden": "true", class: "vui-chevron", "data-chevron": "" }));
      button.disabled = Boolean(item.disabled);
      const panel = h("div", { role: "region", id: `${base}-panel-${item.id}`, "aria-labelledby": button.id, hidden: true, class: "vui-accordion__panel" }, h("div", { class: "vui-accordion__body", "data-body": "" }));
      return h("div", { class: "vui-accordion__item", "data-item-root": item.id }, h(`h${props.headingLevel}`, { class: "vui-accordion__heading" }, button), panel);
    }));
    reflect(false);
  }

  /** Show/hide one panel, animating its height when allowed. */
  function setOpen(id, open, animate) {
    const item = itemOf(id);
    if (!item) return;
    const button = item.querySelector("button");
    const panel = item.querySelector("[role=region]");
    const wasOpen = button.getAttribute("aria-expanded") === "true";
    button.setAttribute("aria-expanded", String(open));
    if (open && !mounted.has(id)) {
      mounted.add(id);
      const content = props.items.find((i) => i.id === id)?.content;
      append(panel.firstElementChild, typeof content === "function" ? content() : content);
    }
    running.get(id)?.cancel?.();
    running.delete(id);
    if (open === wasOpen && panel.hidden === !open) return;
    if (!animate || !areAnimationsEnabled() || typeof panel.animate !== "function") {
      panel.hidden = !open;
      return;
    }
    panel.hidden = false;
    panel.style.overflow = "hidden";
    const full = panel.scrollHeight;
    const animation = panel.animate([{ height: `${open ? 0 : full}px` }, { height: `${open ? full : 0}px` }], { duration: 320, easing: "cubic-bezier(0.22, 1, 0.36, 1)" });
    running.set(id, animation);
    const done = () => {
      if (running.get(id) !== animation) return;
      running.delete(id);
      panel.style.overflow = "";
      panel.hidden = !open;
    };
    animation.finished?.then(done, () => {}); // a cancelled animation rejects: the newer toggle owns the state
  }
  function reflect(animate = true) {
    const open = new Set(openIds());
    for (const item of props.items) setOpen(item.id, open.has(item.id), animate);
  }
  function toggle(id, event) {
    const item = props.items.find((i) => i.id === id);
    if (!item || item.disabled) return;
    const current = openIds();
    let next;
    if (props.type === "single") next = current.includes(id) ? (props.collapsible ? [] : current) : [id];
    else next = current.includes(id) ? current.filter((x) => x !== id) : [...current, id];
    if (next.length === current.length && next.every((x, i) => x === current[i])) return;
    if (!state.controlled) state.set(next);
    props.onChange?.(next, event);
    reflect();
  }

  listen(disposer, root, "click", (event) => {
    const button = event.target.closest("button[data-item]");
    if (button) toggle(button.dataset.item, event);
  });
  rovingTabindex(root, { selector: "button[data-item]", orientation: "vertical", manageTabindex: false }, disposer);
  disposer.add(() => { for (const a of running.values()) a.cancel?.(); });

  build();
  return defineComponent(root, "accordion", disposer, {
    /** @returns {string[]} ids of the open items */
    getValue: () => [...openIds()],
    /** Programmatic change; no callbacks. */
    setValue(ids) {
      state.set(ids ?? []);
      reflect();
    },
    toggle: (id) => toggle(id, new Event("click")),
    update(patch = {}) {
      const { value, ...rest } = patch;
      assignOptions(props, rest);
      if (value !== undefined) state.set(value);
      build();
    },
    headers,
  });
}
