import { msg } from "../../core/i18n.js";
import { h, setAttr, uid, withDefaults, assignOptions } from "../../core/element.js";
import { assertProp, keepNativeMenuOff, listen, warnUnless } from "../../core/events.js";
import { createValueState } from "../../core/form.js";
import { Disposer, defineComponent } from "../../core/lifecycle.js";
import { onOutsidePress, pushLayer } from "../../core/overlay.js";
import { createFloating } from "../../core/position.js";
import * as rules from "../../core/validation.js";
import { createField } from "../inputs/field.js";

const SIZES = ["sm", "md", "lg"];

/** Flatten `[{value,label}]` or `[{group, options:[...]}]` into option objects, validating values. */
function flatten(options) {
  const flat = options.flatMap((o) => (o.options ? o.options : [o]));
  assertProp(flat.every((o) => typeof o.value === "string" && typeof o.label === "string"), "select options need string `value` and `label`");
  assertProp(new Set(flat.map((o) => o.value)).size === flat.length, "select option values must be unique");
  return flat;
}

/**
 * Shared field behaviour (value state, validation, error display, public API) for NativeSelect and Select.
 * `buildControl` supplies the parts that differ: reflecting the value into the DOM.
 */
function createSelectField(props, kind, buildControl) {
  warnUnless(props.label || props.ariaLabel, "Select without `label` or `ariaLabel` has no accessible name");
  const disposer = new Disposer();
  const id = props.id ?? uid(kind);
  const state = createValueState({ value: props.value, defaultValue: props.defaultValue, fallback: "" });
  let externalError = "";
  const field = createField({ id, label: props.label, required: props.required, hideLabel: props.hideLabel, description: props.description, error: props.error, className: props.className });
  field.labelEl.id = `${id}-label`;
  const shell = h("div", { class: "vui-input vui-select" });
  const ctl = buildControl({ id, shell, state, disposer, field, notify: (value, event) => commit(value, event) });
  field.bind(ctl.control);
  field.root.append(field.labelEl, shell, field.descEl, field.errEl);

  const selectedValues = () => String(state.get() ?? "");
  const currentError = () => externalError || rules.validate(selectedValues(), props.required ? [rules.required(props.requiredMessage ?? msg("Select an option."))] : [], {});
  const showError = (message) => {
    field.setError(message);
    shell.dataset.invalid = String(Boolean(message));
  };
  function commit(value, event) {
    externalError = "";
    if (!state.controlled) state.set(value);
    props.onChange?.(value, event);
    ctl.render();
    if (field.hasError()) showError(currentError());
  }
  function sync() {
    shell.dataset.size = SIZES.includes(props.size) ? props.size : "md";
    shell.dataset.disabled = String(Boolean(props.disabled));
    field.setLabel(props.label, props.required);
    field.setDescription(props.description);
    ctl.sync();
  }
  listen(disposer, ctl.control, "blur", (event) => {
    props.onBlur?.(event);
    if (props.validateOn !== "submit" && !ctl.isOpen?.()) showError(currentError());
  });
  listen(disposer, ctl.control, "focus", (event) => props.onFocus?.(event));
  sync();
  ctl.render();
  showError(props.error ?? "");

  return defineComponent(field.root, kind, disposer, {
    control: ctl.control,
    getValue: () => state.get(),
    setValue(next) {
      state.set(next == null ? "" : String(next));
      ctl.render();
    },
    reset() {
      state.set(state.initial ?? "");
      externalError = "";
      ctl.render();
      showError("");
    },
    validate() {
      const message = currentError();
      showError(message);
      return !message;
    },
    isValid: () => !currentError(),
    setError(message) {
      externalError = message ?? "";
      showError(externalError || currentError());
    },
    clearError() {
      externalError = "";
      showError("");
    },
    focus: (opts) => ctl.control.focus(opts),
    update(patch = {}) {
      const { value, ...rest } = patch;
      assignOptions(props, rest);
      if ("options" in rest) flatten(props.options);
      if (value !== undefined) state.set(String(value));
      sync();
      ctl.render();
      if ("error" in rest) showError(rest.error ?? "");
    },
  });
}

/**
 * Styled native `<select>`: the most robust choice (mobile pickers, form semantics, accessibility for free).
 * Same API and value semantics as Input (value / defaultValue, getValue, validate, setError, ...).
 *
 * @param {Object} options
 * @param {{value: string, label: string, disabled?: boolean}[] | {group: string, options: {value: string, label: string, disabled?: boolean}[]}[]} options.options
 * @param {string} [options.placeholder] adds a leading empty, unselectable option with this text
 * @param {string} [options.label] @param {string} [options.description] @param {string} [options.error] @param {string} [options.name]
 * @param {string} [options.value] controlled @param {string} [options.defaultValue] uncontrolled
 * @param {boolean} [options.required] @param {boolean} [options.disabled] @param {"sm"|"md"|"lg"} [options.size]
 * @param {(value: string, event: Event) => void} [options.onChange] @param {"blur"|"submit"} [options.validateOn]
 */
export function NativeSelect(options = {}) {
  const props = withDefaults({ options: [], size: "md", validateOn: "blur" }, options);
  flatten(props.options);
  return createSelectField(props, "native-select", ({ id, shell, state, disposer, notify }) => {
    const select = h("select", { id, class: "vui-input__control vui-select__native" });
    shell.append(select, h("span", { class: "vui-select__chevron", "aria-hidden": "true" }));
    listen(disposer, select, "change", (event) => {
      notify(select.value, event);
    });
    const optionEl = (o) => { const el = h("option", { value: o.value }, o.label); el.disabled = Boolean(o.disabled); return el; };
    return {
      control: select,
      sync() {
        setAttr(select, "name", props.name);
        setAttr(select, "aria-label", props.ariaLabel);
        select.required = Boolean(props.required);
        select.disabled = Boolean(props.disabled);
        const group = (o) => { const g = h("optgroup", { label: o.group }); g.append(...o.options.map(optionEl)); return g; };
        const children = props.options.map((o) => (o.options ? group(o) : optionEl(o)));
        if (props.placeholder) { const ph = h("option", { value: "" }, props.placeholder); ph.disabled = Boolean(props.required); children.unshift(ph); }
        select.replaceChildren(...children);
      },
      render() {
        select.value = String(state.get() ?? "");
        if (select.value !== String(state.get() ?? "")) select.selectedIndex = props.placeholder ? 0 : -1;
      },
    };
  });
}

/**
 * Custom select (ARIA select-only combobox + listbox). Prefer NativeSelect unless you need custom option rendering.
 * Focus stays on the trigger; `aria-activedescendant` follows the highlighted option. A hidden input carries
 * `name`/value so plain `<form>` submission works. The list is portaled (works inside modals) and flips/shifts.
 *
 * Keys: closed - Down/Up/Enter/Space open; typing selects a matching option. Open - Down/Up/Home/End move, Enter/Space
 * choose, Escape closes, Tab chooses the highlighted option then moves on (APG), typing jumps.
 * Same options (including `{ group, options }` groups) and API as NativeSelect; single selection.
 */
export function Select(options = {}) {
  const props = withDefaults({ options: [], size: "md", validateOn: "blur", placeholder: msg("Select…") }, options);
  flatten(props.options);
  return createSelectField(props, "select", ({ id, shell, state, disposer, notify }) => {
    const listId = `${id}-list`;
    const valueText = h("span", { class: "vui-select__value" });
    const button = h("button", { id, type: "button", role: "combobox", "aria-haspopup": "listbox", "aria-expanded": "false", "aria-controls": listId,
      class: "vui-input__control vui-select__button" }, valueText);
    const hidden = h("input", { type: "hidden" });
    const list = h("ul", { id: listId, role: "listbox", tabindex: "-1", "aria-labelledby": `${id}-label`, class: "vui-popup vui-listbox" });
    keepNativeMenuOff(disposer, list);
    list.style.zIndex = "var(--vui-z-dropdown)";
    shell.append(button, hidden, h("span", { class: "vui-select__chevron", "aria-hidden": "true" }));
    const floating = createFloating({ anchor: shell, floating: list, placement: "bottom-start", offset: 4, matchWidth: true, constrainHeight: true });
    let live = null;
    let active = -1;
    let typed = "";
    let typedTimer = null;
    const opts = () => flatten(props.options);
    const optEls = () => [...list.querySelectorAll("[role=option]")];
    const enabled = (i) => opts()[i] && !opts()[i].disabled;
    const indexOfValue = (v) => opts().findIndex((o) => o.value === v);

    function setActive(i) {
      active = i;
      optEls().forEach((el, n) => { el.dataset.active = String(n === i); });
      if (i >= 0) {
        button.setAttribute("aria-activedescendant", optEls()[i].id);
        optEls()[i].scrollIntoView?.({ block: "nearest" });
      } else button.removeAttribute("aria-activedescendant");
    }
    function step(from, dir) {
      const n = opts().length;
      for (let k = 1; k <= n; k++) {
        const i = (((from + dir * k) % n) + n) % n;
        if (enabled(i)) return i;
      }
      return from;
    }
    function edge(dir) {
      const n = opts().length;
      for (let i = dir > 0 ? 0 : n - 1; i >= 0 && i < n; i += dir) if (enabled(i)) return i;
      return -1;
    }
    function choose(i, event) {
      if (!enabled(i)) return;
      notify(opts()[i].value, event);
      close();
    }
    function open(at) {
      if (live || props.disabled) return;
      const sel = indexOfValue(String(state.get() ?? ""));
      floating.show();
      button.setAttribute("aria-expanded", "true");
      live = new Disposer();
      live.add(pushLayer({ onEscape(event) { event.preventDefault(); close(); } }));
      onOutsidePress(() => [list, button], () => close(), live);
      setActive(at === "last" ? edge(-1) : at === "first" ? edge(1) : sel >= 0 ? sel : edge(1));
    }
    function close() {
      if (!live) return;
      live.dispose();
      live = null;
      floating.hide();
      button.setAttribute("aria-expanded", "false");
      button.removeAttribute("aria-activedescendant");
    }
    function typeahead(char) {
      typed += char.toLowerCase();
      clearTimeout(typedTimer);
      typedTimer = setTimeout(() => { typed = ""; }, 600);
      const o = opts();
      const from = live ? active : indexOfValue(String(state.get() ?? ""));
      const order = [...o.keys()].slice(from + (typed.length === 1 ? 1 : 0)).concat([...o.keys()].slice(0, from + (typed.length === 1 ? 1 : 0)));
      const hit = order.find((i) => !o[i].disabled && o[i].label.toLowerCase().startsWith(typed));
      if (hit === undefined) return;
      if (live) setActive(hit);
      else notify(o[hit].value, new Event("change"));
    }

    listen(disposer, button, "click", () => (live ? close() : open()));
    listen(disposer, button, "keydown", (event) => {
      const { key } = event;
      if (!live) {
        if (key === "ArrowDown" || key === "Enter" || key === " ") { event.preventDefault(); open(); }
        else if (key === "ArrowUp") { event.preventDefault(); open("last"); }
        else if (key === "Home") { event.preventDefault(); open("first"); }
        else if (key === "End") { event.preventDefault(); open("last"); }
        else if (key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey) typeahead(key);
        return;
      }
      if (key === "ArrowDown") { event.preventDefault(); setActive(step(active, 1)); }
      else if (key === "ArrowUp") { event.preventDefault(); setActive(step(active, -1)); }
      else if (key === "Home") { event.preventDefault(); setActive(edge(1)); }
      else if (key === "End") { event.preventDefault(); setActive(edge(-1)); }
      else if (key === "Enter" || key === " ") { event.preventDefault(); choose(active, event); }
      else if (key === "Tab") { if (active >= 0) choose(active, event); else close(); }
      else if (key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey) typeahead(key);
    });
    listen(disposer, list, "pointerdown", (event) => event.preventDefault()); // keep focus on the trigger
    listen(disposer, list, "pointermove", (event) => {
      const el = event.target.closest("[role=option]");
      if (el && el.getAttribute("aria-disabled") !== "true") setActive(optEls().indexOf(el));
    });
    listen(disposer, list, "click", (event) => {
      const el = event.target.closest("[role=option]");
      if (el) choose(optEls().indexOf(el), event);
    });
    disposer.add(() => { clearTimeout(typedTimer); live?.dispose(); floating.destroy(); });

    return {
      control: button,
      isOpen: () => Boolean(live),
      sync() {
        setAttr(hidden, "name", props.name);
        setAttr(button, "aria-label", props.ariaLabel);
        button.disabled = Boolean(props.disabled);
        button.setAttribute("aria-required", props.required ? "true" : "false");
        let index = 0;
        const optionEl = (o) => h("li", { id: `${listId}-${index++}`, role: "option", "aria-disabled": o.disabled ? "true" : null, "data-active": "false",
          class: "vui-option" }, h("span", {}, o.label), h("span", { "aria-hidden": "true", class: "vui-option__check" }));
        list.replaceChildren(...props.options.map((entry, g) => {
          if (!entry.options) return optionEl(entry);
          const labelId = `${listId}-group-${g}`;
          return h("li", { role: "presentation" },
            h("div", { id: labelId, class: "vui-option-group__label", role: "presentation" }, entry.group),
            h("ul", { role: "group", "aria-labelledby": labelId, class: "vui-option-group" }, ...entry.options.map(optionEl)));
        }));
        if (live) setActive(Math.min(active, opts().length - 1));
      },
      render() {
        const v = String(state.get() ?? "");
        const sel = indexOfValue(v);
        hidden.value = v;
        valueText.textContent = sel >= 0 ? opts()[sel].label : props.placeholder;
        valueText.toggleAttribute("data-placeholder", sel < 0);
        optEls().forEach((el, i) => {
          el.setAttribute("aria-selected", String(i === sel));
        });
      },
    };
  });
}
