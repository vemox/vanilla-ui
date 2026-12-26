import { h, uid, withDefaults, assignOptions } from "../../core/element.js";
import { listen } from "../../core/events.js";
import { msg } from "../../core/i18n.js";
import { AppIcon } from "../../core/icons.js";
import { Disposer } from "../../core/lifecycle.js";
import { named } from "../extras/inputs-shared.js";
import { createMessages } from "../inputs/field.js";
import { formControl } from "../inputs/form-control.js";
import { mediaUrl } from "../media/media-url.js";

/** @typedef {{ src: string, label: string, value: string, disabled?: boolean }} ImageChoice */

/**
 * Choose one or several images from a grid (a cover, an avatar, a template). A listbox of image options, not an uploader: it shows the
 * images you pass and nothing else. Sources go through the media URL check (http(s), blob, relative, raster data: images); anything else
 * (javascript:, data:image/svg+xml, ...) is not loaded and the option shows its label only.
 * Value: the chosen `value` (or null), or an array of values with `multiple`.
 * @param {{ label?: string, ariaLabel?: string, description?: string, error?: string, items?: ImageChoice[], multiple?: boolean,
 *   value?: string|null|string[], defaultValue?: string|null|string[], required?: boolean, disabled?: boolean, name?: string, id?: string,
 *   size?: string, ratio?: string, className?: string, onChange?: (value: any, event?: Event) => void }} [options]
 *   `size` is the smallest tile width (CSS length, default "7rem"); `ratio` the image aspect ratio (default "1 / 1").
 */
export function ImagePicker(options = {}) {
  const props = withDefaults({ items: [], multiple: false, size: "7rem", ratio: "1 / 1" }, options);
  named(props, "ImagePicker");
  const disposer = new Disposer();
  const id = props.id ?? uid("images");
  const messages0 = createMessages(id, { description: props.description });
  const labelEl = h("span", { id: `${id}-label`, class: "vui-label vui-field__label" }, props.label ?? "");
  const list = h("div", { id: `${id}-list`, class: "vui-image-picker__grid", role: "listbox", "aria-orientation": "horizontal",
    "aria-labelledby": props.label ? labelEl.id : null, "aria-label": props.label ? null : props.ariaLabel,
    "aria-multiselectable": props.multiple ? "true" : null, "aria-required": props.required ? "true" : null, "aria-disabled": props.disabled ? "true" : null });
  list.style.setProperty("--vui-image-picker-size", props.size);
  list.style.setProperty("--vui-image-picker-ratio", props.ratio);
  const hiddenBox = h("div", { hidden: true });
  const root = h("div", { class: ["vui-field vui-image-picker", props.className].filter(Boolean).join(" ") },
    props.label ? labelEl : null, list, messages0.descEl, messages0.errEl, hiddenBox);
  messages0.bind(list, { invalid: false });
  const messages = { setError(m) { messages0.setError(m); list.setAttribute("aria-invalid", String(Boolean(m))); }, hasError: () => messages0.hasError() };

  /** @type {HTMLElement[]} */
  let optionEls = [];
  let active = 0;
  const enabled = (el) => el.getAttribute("aria-disabled") !== "true";
  function build() {
    optionEls = props.items.map((item, i) => {
      const src = mediaUrl(item.src);
      const media = src
        ? h("img", { class: "vui-image-picker__img", src, alt: "", loading: "lazy", decoding: "async", draggable: "false" })
        : h("span", { class: "vui-image-picker__img vui-image-picker__img--missing" }, AppIcon({ name: "image", size: 20 }));
      return h("div", { id: `${id}-opt-${i}`, class: "vui-image-picker__option", role: "option", "data-value": String(item.value), "aria-selected": "false",
        "aria-disabled": item.disabled || props.disabled ? "true" : null, tabindex: "-1" },
      h("span", { class: "vui-image-picker__frame" }, media, h("span", { class: "vui-image-picker__check", "aria-hidden": "true" }, AppIcon({ name: "check", size: 14 }))),
      h("span", { class: "vui-image-picker__label" }, item.label));
    });
    list.replaceChildren(...optionEls);
  }
  build();
  const selectedValues = (value) => (props.multiple ? (Array.isArray(value) ? value : []) : value == null ? [] : [value]);
  const coerce = (v) => {
    const known = new Set(props.items.map((item) => String(item.value)));
    if (props.multiple) return (Array.isArray(v) ? v : v == null ? [] : [v]).map(String).filter((x) => known.has(x));
    return v != null && known.has(String(v)) ? String(v) : null;
  };
  function setTabStop(index) {
    active = Math.max(0, Math.min(index, optionEls.length - 1));
    optionEls.forEach((el, i) => el.setAttribute("tabindex", i === active ? "0" : "-1"));
  }

  const form = formControl({ props, name: "image-picker", root, control: list, disposer, messages, fallback: props.multiple ? [] : null, coerce,
    render: (value) => {
      const chosen = new Set(selectedValues(value));
      for (const el of optionEls) el.setAttribute("aria-selected", String(chosen.has(el.dataset.value)));
      hiddenBox.replaceChildren(...(props.name ? [...chosen].map((v) => h("input", { type: "hidden", name: props.name, value: v })) : []));
      // the tab stop sits on the first chosen option, else the first one that can be used
      if (!list.contains(document.activeElement)) {
        const first = optionEls.findIndex((el) => chosen.has(el.dataset.value));
        setTabStop(first >= 0 ? first : Math.max(0, optionEls.findIndex(enabled)));
      }
    },
    check: (value) => (props.required && !selectedValues(value).length ? msg(props.multiple ? "Choose at least one image." : "Choose an image.") : null),
    api: {
      /** The option elements, in order. */
      options: () => optionEls,
      update(patch) {
        assignOptions(props, patch);
        if ("items" in patch || "disabled" in patch) { build(); form.commit(coerce(form.get())); }
      },
    } });

  function toggle(index, event) {
    const el = optionEls[index];
    if (!el || !enabled(el)) return;
    const value = el.dataset.value;
    if (props.multiple) {
      const current = selectedValues(form.get());
      form.commit(current.includes(value) ? current.filter((v) => v !== value) : [...current, value], event);
    } else form.commit(value, event);
    if (props.required || selectedValues(form.get()).length) form.showError(form.currentError());
  }
  function focusAt(index) {
    setTabStop(index);
    optionEls[active]?.focus();
  }
  // grid geometry: how many options share the first row
  const columns = () => {
    const top = optionEls[0]?.getBoundingClientRect().top ?? 0;
    const n = optionEls.findIndex((el) => el.getBoundingClientRect().top > top + 1);
    return n > 0 ? n : optionEls.length;
  };
  const step = (from, delta) => {
    for (let i = from + delta; i >= 0 && i < optionEls.length; i += delta) if (enabled(optionEls[i])) return i;
    return from;
  };
  let typed = "";
  let typedAt = 0;
  listen(disposer, list, "keydown", (event) => {
    const index = optionEls.indexOf(/** @type {HTMLElement} */ (event.target));
    if (index < 0) return;
    const rtl = getComputedStyle(list).direction === "rtl";
    const cols = columns();
    let next;
    if (event.key === "ArrowRight") next = step(index, rtl ? -1 : 1);
    else if (event.key === "ArrowLeft") next = step(index, rtl ? 1 : -1);
    else if (event.key === "ArrowDown") next = optionEls[index + cols] && enabled(optionEls[index + cols]) ? index + cols : index;
    else if (event.key === "ArrowUp") next = optionEls[index - cols] && enabled(optionEls[index - cols]) ? index - cols : index;
    else if (event.key === "Home") next = step(-1, 1);
    else if (event.key === "End") next = step(optionEls.length, -1);
    else if (event.key === " " || event.key === "Enter") { event.preventDefault(); toggle(index, event); return; }
    else if (event.key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey) {
      const now = Date.now();
      typed = now - typedAt > 800 ? event.key.toLowerCase() : typed + event.key.toLowerCase();
      typedAt = now;
      const order = [...optionEls.slice(index + (typed.length === 1 ? 1 : 0)), ...optionEls.slice(0, index + (typed.length === 1 ? 1 : 0))];
      const hit = order.find((el) => enabled(el) && el.textContent.trim().toLowerCase().startsWith(typed));
      if (hit) focusAt(optionEls.indexOf(hit));
      return;
    } else return;
    event.preventDefault();
    focusAt(next);
  });
  listen(disposer, list, "click", (event) => {
    const el = /** @type {HTMLElement} */ (event.target).closest?.(".vui-image-picker__option");
    const index = optionEls.indexOf(/** @type {HTMLElement} */ (el));
    if (index < 0 || !enabled(optionEls[index])) return;
    focusAt(index);
    toggle(index, event);
  });
  listen(disposer, list, "focusin", (event) => {
    const index = optionEls.indexOf(/** @type {HTMLElement} */ (event.target));
    if (index >= 0) setTabStop(index);
  });
  return form.element;
}
