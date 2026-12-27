import { h } from "./dom.js";

let serial = 0;
const nextId = () => `dk-c${serial += 1}`;

export function slider({ label, min = 0, max = 100, step = 1, value = 0, format = String, onInput }) {
  const id = nextId();
  const range = h("input", { type: "range", id, min, max, step });
  const out = h("output", { for: id });
  const root = h("div", { class: "dk-range" }, h("label", { for: id }, label), out, range);
  root.set = (next) => {
    range.value = String(next);
    const text = format(Number(range.value));
    out.textContent = text;
    range.setAttribute("aria-valuetext", text);
    range.style.setProperty("--fill", `${(Number(range.value) - min) / (max - min || 1) * 100}%`);
  };
  range.addEventListener("input", () => { root.set(range.value); onInput?.(Number(range.value)); });
  root.set(value);
  return root;
}

export function select({ label, options, value, onChange, hidden = false }) {
  const id = nextId();
  const field = h("select", { id }, options.map((option) => h("option", { value: option.id }, option.label)));
  field.value = value ?? options[0]?.id ?? "";
  field.addEventListener("change", () => onChange?.(field.value));
  const root = h("div", { class: "dk-control" }, h("label", { for: id, class: hidden ? "dk-hidden" : null }, label), h("span", { class: "dk-select" }, field, h("app-icon", { name: "chevron" })));
  root.set = (next) => { field.value = next; };
  return root;
}

export function segmented({ label, options, value, onChange, hidden = false }) {
  const name = nextId();
  const inputs = options.map((option) => h("input", { type: "radio", name, value: option.id }));
  const root = h("fieldset", { class: "dk-control dk-segments" }, h("legend", { class: hidden ? "dk-hidden" : null }, label), h("div", {}, options.map((option, i) => h("label", {}, inputs[i], h("span", {}, option.label)))));
  root.set = (next) => { for (const input of inputs) input.checked = input.value === next; };
  root.addEventListener("change", (event) => onChange?.(event.target.value));
  root.set(value);
  return root;
}

export function toggle({ label, note, value = false, onChange }) {
  const id = nextId();
  const input = h("input", { type: "checkbox", role: "switch", id, "aria-describedby": note ? `${id}-n` : null });
  input.checked = value;
  input.addEventListener("change", () => onChange?.(input.checked));
  const root = h("div", { class: "dk-toggle" }, input, h("label", { for: id }, label), note ? h("p", { id: `${id}-n` }, note) : null);
  root.set = (next) => { input.checked = next; };
  return root;
}

export function check({ label, value = false, onChange }) {
  const id = nextId();
  const input = h("input", { type: "checkbox", id });
  input.checked = value;
  input.addEventListener("change", () => onChange?.(input.checked));
  return h("div", { class: "dk-check" }, input, h("label", { for: id }, label));
}

export function textField({ label, value = "", type = "text", placeholder, onInput, onChange }) {
  const id = nextId();
  const input = h("input", { type, id, placeholder, spellcheck: "false", autocomplete: "off" });
  const error = h("p", { class: "dk-control__error", id: `${id}-e`, role: "status" });
  input.value = value;
  input.addEventListener("input", () => onInput?.(input.value));
  input.addEventListener("change", () => onChange?.(input.value));
  const root = h("div", { class: "dk-control" }, h("label", { for: id }, label), input, error);
  root.set = (next) => { input.value = next; };
  root.fail = (text) => {
    error.textContent = text ?? "";
    input.setAttribute("aria-invalid", String(Boolean(text)));
    if (text) input.setAttribute("aria-describedby", error.id);
    else input.removeAttribute("aria-describedby");
  };
  return root;
}
