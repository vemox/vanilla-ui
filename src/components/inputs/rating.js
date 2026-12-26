import { AppIcon } from "../../core/icons.js";
import { msg } from "../../core/i18n.js";
import { cx, h, uid, withDefaults, assignOptions } from "../../core/element.js";
import { assertProp, listen, warnUnless } from "../../core/events.js";
import { createValueState } from "../../core/form.js";
import { Disposer, defineComponent } from "../../core/lifecycle.js";

const SIZES = ["sm", "md", "lg"];
const star = () => AppIcon({ name: "star", inline: false });

/**
 * Star rating. Interactive: a `<fieldset role="radiogroup">` of NATIVE radios (arrow keys, form submission and announcements come from the browser;
 * each radio is named "3 stars"), with hover preview. Clicking the selected star again (or pressing Delete/Backspace) clears it when `allowClear`.
 * Read-only: a single `role="img"` named "3.5 out of 5 stars" that can show fractional values.
 * Value 0 means "no rating". `value` controls it, `defaultValue` leaves it uncontrolled.
 *
 * - [options]
 * - [options.label] (or `ariaLabel`) - [options.max=5] - [options.value] controlled - [options.defaultValue=0] uncontrolled
 * - [options.readOnly] - [options.allowClear=true] - [options.size="md"] - [options.name] - [options.disabled]
 * - [options.onChange]
 * Returns with getValue(): number, setValue(n), reset(), focus(), update(patch), destroy()
 * @param {{ label?: string, ariaLabel?: string, max?: number, value?: number, defaultValue?: number, readOnly?: boolean, allowClear?: boolean, size?: import("../../types.js").Size, name?: string, disabled?: boolean, className?: string, onChange?: (value: number, event: Event) => void }} [options]
 */
export function Rating(options = {}) {
  const props = withDefaults({ max: 5, allowClear: true, size: "md" }, options);
  warnUnless(props.label || props.ariaLabel, "Rating without `label` or `ariaLabel` has no accessible name");
  assertProp(Number.isInteger(props.max) && props.max >= 1, "Rating max must be a positive integer");
  const disposer = new Disposer();
  const id = props.id ?? uid("rating");
  const name = props.name ?? `${id}-name`;
  const state = createValueState({ value: props.value, defaultValue: props.defaultValue, fallback: 0 });
  let hover = 0;

  const legend = h("legend", { class: "vui-choice__legend" });
  const row = h("div", { class: "vui-rating__row" });
  const root = h("fieldset", { id, class: cx("vui-choice vui-rating", props.className) }, legend, row);
  const radios = () => [...row.querySelectorAll("input[type=radio]")];
  const label = () => props.label ?? props.ariaLabel ?? msg("Rating");
  const description = (v) => msg(props.max === 1 ? "{value} out of {max} star" : "{value} out of {max} stars", { value: v, max: props.max });

  function buildInteractive() {
    root.removeAttribute("role");
    root.removeAttribute("aria-label");
    root.setAttribute("role", "radiogroup");
    if (props.ariaLabel && !props.label) root.setAttribute("aria-label", props.ariaLabel);
    row.className = "vui-rating__row";
    root.dataset.size = SIZES.includes(props.size) ? props.size : "md";
    row.replaceChildren(...Array.from({ length: props.max }, (_, i) => {
      const n = i + 1;
      const input = h("input", { type: "radio", name, value: String(n), class: "ui:peer ui:sr-only" });
      input.disabled = Boolean(props.disabled);
      return h("label", { "data-star": String(n), class: "vui-rating__star" },
        input, h("span", { class: "ui:sr-only" }, `${n} ${n === 1 ? "star" : "stars"}`), h("span", { "aria-hidden": "true", "data-glyph": "", class: "vui-rating__glyph" }, star()));
    }));
  }
  function buildReadOnly() {
    root.removeAttribute("role");
    row.className = "vui-rating__row";
    root.dataset.size = SIZES.includes(props.size) ? props.size : "md";
    row.setAttribute("role", "img");
    row.replaceChildren(...Array.from({ length: props.max }, () => h("span", { "aria-hidden": "true", "data-glyph": "", class: "vui-rating__glyph vui-rating__glyph--static" },
      star(), h("span", { "data-fill": "", class: "vui-rating__fill" }, star()))));
  }

  function paint() {
    const value = Number(state.get());
    const shown = hover || value;
    if (props.readOnly) {
      [...row.children].forEach((star, i) => { star.querySelector("[data-fill]").style.width = `${Math.max(0, Math.min(1, value - i)) * 100}%`; });
      row.setAttribute("aria-label", `${label()}: ${description(value)}`);
    } else {
      row.removeAttribute("aria-label");
      radios().forEach((input, i) => {
        input.checked = i + 1 === value;
        input.closest("label").toggleAttribute("data-on", i + 1 <= shown);
      });
    }
  }
  function build() {
    legend.textContent = props.label ?? "";
    legend.hidden = !props.label || props.readOnly;
    props.readOnly ? buildReadOnly() : buildInteractive();
    paint();
  }
  function commit(next, event) {
    if (!state.controlled) state.set(next);
    props.onChange?.(next, event);
    paint();
  }

  listen(disposer, row, "change", (event) => {
    if (event.target instanceof HTMLInputElement) commit(Number(event.target.value), event);
  });
  listen(disposer, row, "click", (event) => {
    const input = event.target.closest("input[type=radio]");
    if (input && props.allowClear && Number(input.value) === Number(state.get())) commit(0, event); // an already-selected radio fires no `change`: clicking it again clears
  });
  listen(disposer, row, "keydown", (event) => {
    if (props.allowClear && !props.readOnly && (event.key === "Delete" || event.key === "Backspace") && Number(state.get()) > 0) { event.preventDefault(); commit(0, event); }
  });
  listen(disposer, row, "pointerover", (event) => {
    const star = event.target.closest("[data-star]");
    if (star && !props.readOnly && !props.disabled) { hover = Number(star.dataset.star); paint(); }
  });
  listen(disposer, row, "pointerleave", () => { if (hover) { hover = 0; paint(); } });

  build();
  return defineComponent(root, "rating", disposer, {
    getValue: () => Number(state.get()),
    setValue(next) { state.set(Number(next) || 0); paint(); },
    reset() { state.set(state.initial ?? 0); paint(); },
    focus() { (radios().find((r) => r.checked) ?? radios()[0])?.focus(); },
    update(patch = {}) {
      const { value, ...rest } = patch;
      assignOptions(props, rest);
      assertProp(Number.isInteger(props.max) && props.max >= 1, "Rating max must be a positive integer");
      if (value !== undefined) state.set(Number(value) || 0);
      build();
    },
  });
}
