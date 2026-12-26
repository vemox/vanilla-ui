import { msg } from "../../core/i18n.js";
import { AppIcon } from "../../core/icons.js";
import { h, uid, withDefaults } from "../../core/element.js";
import { assertProp, keepNativeMenuOff, listen, warnUnless } from "../../core/events.js";
import { Disposer } from "../../core/lifecycle.js";
import { onOutsidePress, pushLayer } from "../../core/overlay.js";
import { createFloating } from "../../core/position.js";
import { debounce } from "../../core/utilities.js";
import { normalizeText } from "../data-display/data-table-model.js";
import { createField } from "./field.js";
import { formControl } from "./form-control.js";

const unique = (list) => [...new Set(list)];

/** A removable chip used by MultiSelect and TagInput. */
function chip(label, onRemove, disabled) {
  const button = h("button", { type: "button", class: "vui-chip__remove", "aria-label": msg("Remove {name}", { name: label }) }, AppIcon({ name: "close" }));
  button.disabled = Boolean(disabled);
  button.addEventListener("click", onRemove);
  return h("li", { class: "vui-chip" }, h("span", { class: "vui-chip__label" }, label), button);
}

function createCombobox(options, multiple) {
  const props = withDefaults({ options: [], debounce: 200, placeholder: "", emptyText: msg("No matches."), loadingText: msg("Loading…"), errorText: msg("Could not load options.") }, options);
  warnUnless(props.label || props.ariaLabel, "Combobox without `label` or `ariaLabel` has no accessible name");
  assertProp(!props.loadOptions || typeof props.loadOptions === "function", "loadOptions must be a function");
  const disposer = new Disposer();
  const id = props.id ?? uid("combobox");
  const listId = `${id}-list`;
  const field = createField({ id, label: props.label, required: props.required, hideLabel: props.hideLabel, description: props.description, className: props.className });
  field.labelEl.id = `${id}-label`;

  const input = h("input", { id, type: "text", role: "combobox", autocomplete: "off", spellcheck: "false", "aria-autocomplete": "list", "aria-expanded": "false",
    "aria-controls": listId, "aria-label": props.ariaLabel, class: "vui-combobox__input", placeholder: props.placeholder || " " }); // never empty: CSS asks :placeholder-shown
  input.disabled = Boolean(props.disabled);
  const chips = h("ul", { class: "vui-chips", "aria-label": msg("Selected") });
  const hidden = h("span", { hidden: true });
  const shell = h("div", { class: "vui-control vui-combobox", "data-size": props.size ?? "md" }, multiple ? chips : null, input, h("span", { class: "vui-control__chevron", "aria-hidden": "true" }, AppIcon({ name: "chevron-down" })), hidden);
  const list = h("ul", { id: listId, role: "listbox", class: "vui-listbox", "aria-labelledby": `${id}-label` });
  keepNativeMenuOff(disposer, list);
  if (multiple) list.setAttribute("aria-multiselectable", "true");
  const status = h("div", { class: "vui-listbox__status", role: "status" });
  const panel = h("div", { class: "vui-popup", "data-vui-popup": "" }, list, status);
  field.bind(input);
  field.root.append(field.labelEl, shell, field.descEl, field.errEl);

  const known = new Map(props.options.map((o) => [o.value, o]));
  const floating = createFloating({ anchor: shell, floating: panel, placement: "bottom-start", offset: 4, matchWidth: true, constrainHeight: true });
  let shown = [];
  let active = -1;
  let live = null;
  let request = null;
  let form = null; // set after formControl() exists

  const labelOf = (value) => known.get(value)?.label ?? value;
  const selected = () => (multiple ? form.get() : form.get() ? [form.get()] : []);

  function setActive(index) {
    active = index;
    [...list.children].forEach((el, i) => { el.dataset.active = String(i === index); });
    const el = list.children[index];
    if (el) {
      input.setAttribute("aria-activedescendant", el.id);
      el.scrollIntoView?.({ block: "nearest" });
    } else input.removeAttribute("aria-activedescendant");
  }
  const enabledFrom = (from, step) => {
    for (let k = 1; k <= shown.length; k++) {
      const i = (((from + step * k) % shown.length) + shown.length) % shown.length;
      if (!shown[i].disabled) return i;
    }
    return -1;
  };
  function renderList(state = "ready") {
    const picked = new Set(selected());
    list.replaceChildren(...(state === "ready" ? shown : []).map((o, i) => h("li", {
      id: `${listId}-${i}`, role: "option", class: "vui-option", "aria-selected": String(picked.has(o.value)), "aria-disabled": o.disabled ? "true" : null, "data-index": String(i),
    }, h("span", {}, o.label), h("span", { class: "vui-option__check", "aria-hidden": "true" }))));
    status.textContent = state === "loading" ? props.loadingText : state === "error" ? props.errorText : shown.length ? "" : props.emptyText;
    status.hidden = !status.textContent;
    floating.update();
  }
  function showMatches(query) {
    const words = normalizeText(query).split(" ").filter(Boolean);
    shown = props.options.filter((o) => words.every((w) => normalizeText(o.label).includes(w)));
    renderList();
    setActive(enabledFrom(-1, 1));
  }
  async function load(query) {
    request?.abort();
    const controller = (request = new AbortController());
    shown = [];
    renderList("loading");
    setActive(-1);
    try {
      const result = await props.loadOptions(query, { signal: controller.signal });
      if (controller.signal.aborted) return;
      shown = result;
      for (const o of result) known.set(o.value, o);
      renderList();
      setActive(enabledFrom(-1, 1));
    } catch (error) {
      if (controller.signal.aborted) return;
      console.error("[vanilla-ui] loadOptions failed", error);
      renderList("error");
    }
  }
  const lazyLoad = debounce(load, props.debounce);
  const search = (query) => (props.loadOptions ? lazyLoad(query) : showMatches(query));

  function open(query = "") {
    if (props.disabled) return;
    if (!live) {
      live = new Disposer();
      floating.show();
      input.setAttribute("aria-expanded", "true");
      live.add(pushLayer({ onEscape(event) { event.preventDefault(); close(); } }));
      onOutsidePress(() => [panel, shell], () => close(), live);
    }
    if (props.loadOptions) load(query); else showMatches(query);
    if (!multiple) {
      const current = shown.findIndex((o) => o.value === form.get());
      if (current >= 0) setActive(current);
    }
  }
  function close() {
    lazyLoad.cancel();
    request?.abort();
    if (!live) return;
    live.dispose();
    live = null;
    floating.hide();
    input.setAttribute("aria-expanded", "false");
    input.removeAttribute("aria-activedescendant");
    syncText();
  }
  function syncText() {
    input.value = multiple || !form.get() ? "" : labelOf(form.get());
  }
  function choose(index, event) {
    const option = shown[index];
    if (!option || option.disabled) return;
    known.set(option.value, option);
    if (multiple) {
      const now = form.get();
      input.value = "";
      form.commit(now.includes(option.value) ? now.filter((v) => v !== option.value) : [...now, option.value], event);
      search("");
      setActive(Math.min(index, shown.length - 1));
    } else {
      form.commit(option.value, event);
      close();
    }
  }

  form = formControl({
    props, name: multiple ? "multi-select" : "combobox", root: field.root, control: input, disposer, messages: field,
    fallback: multiple ? [] : "",
    coerce: (v) => (multiple ? unique((v ?? []).map(String)) : String(v ?? "")),
    render(value) {
      if (!form) return; // first paint happens below, once `form` exists
      paintValue(value);
    },
    api: {
      open: () => open(""),
      close,
      isOpen: () => Boolean(live),
      /** Replace the static options. */
      setOptions(next) {
        props.options = next;
        for (const o of next) known.set(o.value, o);
        paintValue(form.get());
        if (live) search("");
      },
    },
  });

  function paintValue(value) {
    const values = multiple ? value : value ? [value] : [];
    if (multiple) {
      chips.replaceChildren(...values.map((v) => chip(labelOf(v), (event) => {
        form.commit(form.get().filter((x) => x !== v), event);
        input.focus();
        if (live) renderList();
      }, props.disabled)));
      chips.hidden = values.length === 0;
    } else input.value = value ? labelOf(value) : "";
    hidden.replaceChildren(...(props.name ? values.map((v) => h("input", { type: "hidden", name: props.name, value: v })) : []));
    if (live) {
      const picked = new Set(values);
      [...list.children].forEach((el, i) => el.setAttribute("aria-selected", String(picked.has(shown[i]?.value))));
    }
  }
  paintValue(form.get());

  listen(disposer, input, "input", () => {
    if (!live) open(input.value); else search(input.value);
    if (!multiple && input.value === "" && form.get()) form.commit("", new Event("change"));
  });
  listen(disposer, input, "click", () => { if (!live) open(""); });
  listen(disposer, input, "keydown", (event) => {
    const { key } = event;
    if (key === "ArrowDown" || key === "ArrowUp") {
      event.preventDefault();
      if (!live) open("");
      else setActive(enabledFrom(active < 0 && key === "ArrowUp" ? 0 : active, key === "ArrowDown" ? 1 : -1));
    } else if (key === "Enter" && live) {
      event.preventDefault();
      choose(active, event);
    } else if (key === "Tab") close();
    else if (key === "Escape" && !live && input.value) {
      event.preventDefault();
      input.value = "";
      if (!multiple && form.get()) form.commit("", event);
    } else if (key === "Backspace" && multiple && !input.value && form.get().length) {
      form.commit(form.get().slice(0, -1), event);
      if (live) renderList();
    }
  });
  listen(disposer, input, "blur", () => { close(); syncText(); if (props.validateOn !== "submit") form.showError(form.currentError()); });
  listen(disposer, panel, "pointerdown", (event) => event.preventDefault()); // focus stays in the input
  listen(disposer, list, "pointermove", (event) => {
    const el = event.target.closest("[role=option]");
    if (el && el.getAttribute("aria-disabled") !== "true") setActive(Number(el.dataset.index));
  });
  listen(disposer, list, "click", (event) => {
    const el = event.target.closest("[role=option]");
    if (el) choose(Number(el.dataset.index), event);
  });
  disposer.add(() => { close(); floating.destroy(); });
  return form.element;
}

/**
 * Editable combobox with filtering (a searchable select). The value is the chosen option's `value` ("" = none).
 * - [options]
 * - [options.options] static options
 * - [options.loadOptions] async options; stale requests are aborted
 * - [options.label] - [options.name] - [options.value] - [options.defaultValue]
 * - [options.required] - [options.disabled] - [options.onChange]
 * @param {import("../../types.js").FieldOptions & { options?: import("../../types.js").Option[], loadOptions?: (query: string, ctx: { signal: AbortSignal }) => Promise<import("../../types.js").Option[]>, placeholder?: string, debounce?: number, emptyText?: string, loadingText?: string, errorText?: string, value?: string, defaultValue?: string, onChange?: (value: string, event: Event) => void }} [options]
 */
export const Combobox = (options = {}) => createCombobox(options, false);

/**
 * Like Combobox, but the value is an array shown as removable chips. Backspace in the empty input removes the last one.
 * @param {import("../../types.js").FieldOptions & { options?: import("../../types.js").Option[], loadOptions?: (query: string, ctx: { signal: AbortSignal }) => Promise<import("../../types.js").Option[]>, placeholder?: string, debounce?: number, emptyText?: string, loadingText?: string, errorText?: string, value?: string[], defaultValue?: string[], onChange?: (value: string[], event: Event) => void }} [options]
 */
export const MultiSelect = (options = {}) => createCombobox(options, true);

/**
 * Free-text tags. Enter or comma adds, pasting a list splits it, Backspace removes the last one. Duplicates are ignored case-insensitively.
 * - [options]
 * - [options.validateTag] return a message to reject a tag
 * - [options.maxTags] plus the usual label / name / value / defaultValue / required / onChange
 * @param {import("../../types.js").FieldOptions & { value?: string[], defaultValue?: string[], placeholder?: string, maxTags?: number, validateTag?: (tag: string, tags: string[]) => string|null, onChange?: (value: string[], event: Event) => void }} [options]
 */
export function TagInput(options = {}) {
  const props = withDefaults({ placeholder: msg("Add a tag…") }, options);
  warnUnless(props.label || props.ariaLabel, "TagInput without `label` or `ariaLabel` has no accessible name");
  const disposer = new Disposer();
  const id = props.id ?? uid("tags");
  const field = createField({ id, label: props.label, required: props.required, hideLabel: props.hideLabel, description: props.description, className: props.className });
  const chips = h("ul", { class: "vui-chips", "aria-label": msg("Tags") });
  const input = h("input", { id, type: "text", class: "vui-combobox__input", placeholder: props.placeholder, "aria-label": props.ariaLabel, autocomplete: "off" });
  input.disabled = Boolean(props.disabled);
  const hidden = h("span", { hidden: true });
  field.bind(input);
  field.root.append(field.labelEl, h("div", { class: "vui-control vui-combobox", "data-size": props.size ?? "md" }, chips, input, hidden), field.descEl, field.errEl);

  const form = formControl({
    props, name: "tag-input", root: field.root, control: input, disposer, messages: field, fallback: [], coerce: (v) => unique(v ?? []),
    render(tags) {
      chips.replaceChildren(...tags.map((tag, i) => chip(tag, (event) => { form.commit(form.get().filter((_, n) => n !== i), event); input.focus(); }, props.disabled)));
      chips.hidden = tags.length === 0;
      hidden.replaceChildren(...(props.name ? tags.map((v) => h("input", { type: "hidden", name: props.name, value: v })) : []));
    },
  });

  /** @returns {string} the rejected parts, so they stay in the input for correction */
  function add(parts, event) {
    const tags = [...form.get()];
    const rejected = [];
    let message = "";
    for (const tag of parts.map((p) => p.trim()).filter(Boolean)) {
      if (tags.some((t) => t.toLowerCase() === tag.toLowerCase())) continue;
      const problem = props.maxTags != null && tags.length >= props.maxTags ? msg("Add at most {n} tags.", { n: props.maxTags }) : props.validateTag?.(tag, tags);
      if (problem) { message = problem; rejected.push(tag); } else tags.push(tag);
    }
    if (tags.length !== form.get().length) form.commit(tags, event);
    form.showError(message);
    return rejected.join(", ");
  }
  listen(disposer, input, "keydown", (event) => {
    if ((event.key === "Enter" || event.key === ",") && !event.isComposing) {
      if (event.key === "Enter" && !input.value.trim()) return; // let the form submit
      event.preventDefault();
      input.value = add(input.value.split(","), event);
    } else if (event.key === "Backspace" && !input.value && form.get().length) form.commit(form.get().slice(0, -1), event);
  });
  listen(disposer, input, "paste", (event) => {
    const text = event.clipboardData?.getData("text") ?? "";
    if (!/[,;\n\t]/.test(text)) return;
    event.preventDefault();
    input.value = add((input.value + text).split(/[,;\n\t]+/), event);
  });
  listen(disposer, input, "blur", () => { if (input.value.trim()) input.value = add([input.value], new Event("change")); });
  return form.element;
}
