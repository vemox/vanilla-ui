import { append, cx, h, uid, withDefaults, assignOptions } from "../../core/element.js";
import { assertProp, listen, warnUnless } from "../../core/events.js";
import { slidingIndicator } from "../../core/indicator.js";
import { createValueState } from "../../core/form.js";
import { rovingTabindex } from "../../core/keyboard.js";
import { Disposer, defineComponent } from "../../core/lifecycle.js";

/** Normalise content (string, Node, array, or a function returning one of those). */
const resolveContent = (content) => (typeof content === "function" ? content() : content);

/**
 * Tabs (WAI-ARIA tabs pattern): role=tablist/tab/tabpanel, roving tabindex, aria-selected/aria-controls/aria-labelledby.
 * Arrow keys move between tabs (skipping disabled), Home/End jump; with `activation: "automatic"` (default) focus selects,
 * with "manual" Enter/Space selects. Panel content may be a function: it is called once, the first time the tab is shown.
 *
 * @param {Object} options
 * @param {{ id: string, label: string, content?: any, disabled?: boolean }[]} options.tabs ids must be unique strings
 * @param {string} [options.value] controlled selected id @param {string} [options.defaultValue] uncontrolled (default: first enabled tab)
 * @param {"horizontal"|"vertical"} [options.orientation="horizontal"] @param {"automatic"|"manual"} [options.activation="automatic"]
 * @param {string} [options.label] accessible name of the tablist @param {(id: string, event: Event) => void} [options.onChange] @param {string} [options.className]
 * @returns with getValue(), setValue(id), getPanel(id), update(patch), destroy()
 */
export function Tabs(options = {}) {
  const props = withDefaults({ tabs: [], orientation: "horizontal", activation: "automatic" }, options);
  warnUnless(props.label, "Tabs without `label`: give the tab list an accessible name");
  const disposer = new Disposer();
  const base = props.id ?? uid("tabs");
  const firstEnabled = () => props.tabs.find((t) => !t.disabled)?.id ?? null;
  const state = createValueState({ value: props.value, defaultValue: props.defaultValue, fallback: firstEnabled() });
  const mounted = new Set();

  const tablist = h("div", { role: "tablist" });
  const panels = h("div", { class: "vui-tabs__panels" });
  const root = h("div", { class: cx("vui-tabs", props.className) }, tablist, panels);
  const tabEls = () => [...tablist.querySelectorAll("[role=tab]")];
  const moveIndicator = slidingIndicator(tablist, () => tablist.querySelector('[role=tab][aria-selected="true"]'), disposer);

  function build() {
    const ids = props.tabs.map((t) => t.id);
    assertProp(ids.every((id) => typeof id === "string") && new Set(ids).size === ids.length, "tab ids must be unique strings");
    const vertical = props.orientation === "vertical";
    tablist.className = "vui-tabs__list";
    root.dataset.orientation = vertical ? "vertical" : "horizontal";
    tablist.setAttribute("aria-orientation", props.orientation);
    if (props.label) tablist.setAttribute("aria-label", props.label);
    tablist.replaceChildren(...props.tabs.map((t) => {
      const el = h("button", { type: "button", role: "tab", id: `${base}-tab-${t.id}`, "aria-controls": `${base}-panel-${t.id}`, "data-tab": t.id, class: "vui-tab" }, t.label);
      el.disabled = Boolean(t.disabled);
      return el;
    }));
    panels.replaceChildren(...props.tabs.map((t) => h("div", { role: "tabpanel", id: `${base}-panel-${t.id}`, "aria-labelledby": `${base}-tab-${t.id}`, "data-panel": t.id, tabindex: "0",
      class: "vui-tabs__panel" })));
    mounted.clear();
    reflect();
  }
  function reflect() {
    const selected = props.tabs.some((t) => t.id === state.get()) ? state.get() : firstEnabled();
    for (const el of tabEls()) {
      const on = el.dataset.tab === selected;
      el.setAttribute("aria-selected", String(on));
      el.tabIndex = on ? 0 : -1;
    }
    for (const panel of panels.children) {
      const on = panel.dataset.panel === selected;
      panel.hidden = !on;
      if (on && !mounted.has(panel.dataset.panel)) {
        mounted.add(panel.dataset.panel);
        append(panel, resolveContent(props.tabs.find((t) => t.id === selected)?.content));
      }
    }
    if (!tabEls().some((el) => el.tabIndex === 0)) tabEls().find((el) => !el.disabled)?.setAttribute("tabindex", "0");
    moveIndicator();
  }
  function select(id, event) {
    if (id === state.get()) return;
    if (!state.controlled) state.set(id);
    props.onChange?.(id, event);
    reflect(); // controlled: restores the app's value unless it accepted the change via setValue
  }

  listen(disposer, tablist, "click", (event) => {
    const el = event.target.closest("[role=tab]");
    if (el && !el.disabled) select(el.dataset.tab, event);
  });
  rovingTabindex(tablist, {
    selector: "[role=tab]",
    orientation: () => props.orientation,
    onMove: (el, event) => { if (props.activation === "automatic") select(el.dataset.tab, event); },
  }, disposer);

  build();
  return defineComponent(root, "tabs", disposer, {
    getValue: () => state.get(),
    /** Programmatic selection; no callbacks. */
    setValue(id) {
      state.set(id);
      reflect();
    },
    getPanel: (id) => panels.querySelector(`[data-panel="${id}"]`),
    update(patch = {}) {
      const { value, ...rest } = patch;
      assignOptions(props, rest);
      if (value !== undefined) state.set(value);
      build();
    },
  });
}
