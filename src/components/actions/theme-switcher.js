import { h, uid, withDefaults } from "../../core/element.js";
import { listen } from "../../core/events.js";
import { msg } from "../../core/i18n.js";
import { AppIcon } from "../../core/icons.js";
import { Disposer, defineComponent } from "../../core/lifecycle.js";
import { peekConfig } from "../../core/config.js";
import { getTheme, getThemes, onThemeChange, onThemesChange } from "../../themes/theme-manager.js";
import { resolveTransitionId, THEME_TRANSITIONS, transitionTheme, WIPE_DIRECTIONS } from "../../themes/theme-transitions.js";

const ICONS = { light: "sun", dark: "moon", system: "monitor" };

/**
 * Choose a theme and how the change is animated.
 * The list comes from the theme registry: themes registered later appear by themselves. With more than `maxButtons`
 * themes, the registered ones move into a menu grouped by category.
 * @param {{ label?: string, themes?: string[], transition?: string, duration?: number, easing?: string, direction?: string,
 *   showTransitions?: boolean, iconOnly?: boolean, maxButtons?: number, storageKey?: string, onChange?: (theme: string) => void,
 *   onTransitionChange?: (transition: string) => void, className?: string }} [options]
 *   `themes` limits the list to these names; `storageKey` remembers the chosen animation.
 */
export function ThemeSwitcher(options = {}) {
  const props = withDefaults({ label: msg("Theme"), showTransitions: true, iconOnly: false, maxButtons: 5 }, options);
  const disposer = new Disposer();
  let transition = props.transition;
  let direction = props.direction ?? "right";
  const store = (read, value) => {
    if (!props.storageKey) return null;
    try {
      return read ? window.localStorage.getItem(props.storageKey) : window.localStorage.setItem(props.storageKey, value);
    } catch {
      return null; // storage can be blocked
    }
  };
  const [savedId, savedDirection] = (store(true) ?? "").split(":");
  // a retired id (the old "pixel" raster) becomes its replacement ("circle") instead of failing
  if (resolveTransitionId(savedId)) transition = resolveTransitionId(savedId);
  if (transition !== undefined) transition = resolveTransitionId(transition) ?? undefined;
  if (WIPE_DIRECTIONS.includes(savedDirection)) direction = savedDirection;
  transition ??= peekConfig("theme").transition;

  const labels = { light: msg("Light"), dark: msg("Dark"), system: msg("System") };
  const group = h("div", { class: "vui-themes__options", role: "group", "aria-label": props.label });
  const moreId = uid("themes-more");
  const more = h("select", { id: moreId, class: "vui-control vui-themes__select vui-themes__more", "aria-label": msg("More themes") });
  let buttons = [];
  const themes = () => getThemes().filter((t) => !props.themes || props.themes.includes(t.name));
  const labelOf = (t) => labels[t.name] ?? t.label;
  function build() {
    const all = themes();
    const inMenu = all.length > props.maxButtons ? all.filter((t) => !t.builtin) : [];
    buttons = all.filter((t) => !inMenu.includes(t)).map((t) => h("button", {
      type: "button", class: "vui-themes__option", "data-value": t.name, "aria-pressed": "false",
      "aria-label": props.iconOnly ? labelOf(t) : null, title: labelOf(t),
    }, AppIcon({ name: ICONS[t.name] ?? "palette" }), props.iconOnly ? null : h("span", {}, labelOf(t))));
    group.replaceChildren(...buttons);
    const categories = [...new Set(inMenu.map((t) => t.category ?? ""))];
    more.replaceChildren(h("option", { value: "" }, msg("More themes")), ...categories.map((category) => {
      const options = inMenu.filter((t) => (t.category ?? "") === category).map((t) => h("option", { value: t.name }, labelOf(t)));
      return category ? h("optgroup", { label: category }, options) : options;
    }).flat());
    more.hidden = !inMenu.length;
  }
  build();
  const names = { circle: msg("Circular reveal"), "circle-push": msg("Circular push"), "anime-cut": msg("Anime cut"), wipe: msg("Directional wipe"), fade: msg("Soft fade") };
  const directions = { right: msg("Left to right"), left: msg("Right to left"), down: msg("Top to bottom"), up: msg("Bottom to top"), diagonal: msg("Diagonal") };
  const id = uid("themes");
  const picker = h("select", { id, class: "vui-control vui-themes__select" }, THEME_TRANSITIONS.map((t) => h("option", { value: t.id }, names[t.id])));
  const way = h("select", { class: "vui-control vui-themes__select", "aria-label": msg("Wipe direction") }, WIPE_DIRECTIONS.map((d) => h("option", { value: d }, directions[d])));
  picker.value = transition;
  way.value = direction;
  const extra = props.showTransitions ? h("div", { class: "vui-themes__motion" }, h("label", { for: id }, msg("Animation")), picker, way) : null;
  const root = h("div", { class: ["vui-themes", props.className] }, group, more, extra);

  const sync = () => {
    const { preference } = getTheme();
    for (const button of buttons) button.setAttribute("aria-pressed", String(button.dataset.value === preference));
    more.value = [...more.options].some((o) => o.value === preference) ? preference : "";
    way.hidden = transition !== "wipe";
  };
  const select = (name, origin, force) => {
    const done = transitionTheme(name, { transition, direction, origin, force, ...(props.duration != null && { duration: props.duration }), ...(props.easing && { easing: props.easing }) });
    done.then(sync);
    return done;
  };
  const setTransition = (next) => {
    next = resolveTransitionId(next);
    if (!next) return;
    transition = picker.value = next;
    store(false, `${transition}:${direction}`);
    sync();
  };
  listen(disposer, group, "click", (event) => {
    const button = event.target.closest("[data-value]");
    if (!button) return;
    select(button.dataset.value, event);
    props.onChange?.(button.dataset.value);
  });
  listen(disposer, more, "change", () => {
    if (!more.value) return;
    select(more.value, more);
    props.onChange?.(more.value);
  });
  listen(disposer, picker, "change", () => {
    setTransition(picker.value);
    props.onTransitionChange?.(transition);
  });
  listen(disposer, way, "change", () => {
    direction = way.value;
    store(false, `${transition}:${direction}`);
  });
  disposer.add(onThemeChange(sync));
  disposer.add(onThemesChange(() => {
    build();
    sync();
  }));
  sync();
  return defineComponent(root, "theme-switcher", disposer, {
    setTheme: (name, origin) => select(name, origin),
    getTransition: () => transition,
    setTransition,
    /** Play the current animation again without changing the theme. */
    replay: (origin) => select(getTheme().preference, origin, true),
  });
}
