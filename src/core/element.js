/** DOM helpers shared by all components. */

const SVG_NS = "http://www.w3.org/2000/svg";
const PROPERTY_KEYS = new Set(["value", "checked", "disabled", "indeterminate", "selected", "readOnly", "hidden", "multiple"]);

/**
 * Compose class names from strings, arrays and `{ name: condition }` objects.
 * @param {...(string|false|null|undefined|Array|Object<string, any>)} parts
 * @returns {string}
 */
export function cx(...parts) {
  const out = [];
  for (const part of parts) {
    if (!part) continue;
    if (typeof part === "string") out.push(part);
    else if (Array.isArray(part)) out.push(cx(...part));
    else if (typeof part === "object") {
      for (const [name, on] of Object.entries(part)) if (on) out.push(name);
    }
  }
  return out.join(" ");
}

let idCounter = 0;
/** Generate a document-unique id. @param {string} [prefix] */
export function uid(prefix = "vui") {
  idCounter += 1;
  return `${prefix}-${idCounter}`;
}

/**
 * Set or remove an attribute. `true` -> empty attribute; `false`/`null`/`undefined` -> removed.
 * @param {Element} el @param {string} name @param {unknown} value
 */
export function setAttr(el, name, value) {
  if (value === false || value == null) el.removeAttribute(name);
  else el.setAttribute(name, value === true ? "" : String(value));
}

/** Apply a props object to an element (class, style, dataset, on* handlers, properties, attributes). */
export function applyProps(el, props = {}) {
  for (const [key, value] of Object.entries(props)) {
    if (value === undefined) continue;
    if (key === "class" || key === "className") el.setAttribute("class", cx(value));
    else if (key === "style") applyStyle(el, value);
    else if (key === "dataset") for (const [k, v] of Object.entries(value ?? {})) setAttr(el, `data-${k.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)}`, v);
    else if (/^on[A-Z]/.test(key)) {
      if (typeof value !== "function") throw new TypeError(`${key} must be a function`);
      el.addEventListener(key.slice(2).toLowerCase(), value);
    } else if (PROPERTY_KEYS.has(key) && key in el) el[key] = value;
    else setAttr(el, key, value);
  }
}

function applyStyle(el, style) {
  if (typeof style === "string") el.style.cssText = style;
  else for (const [k, v] of Object.entries(style ?? {})) {
    if (k.startsWith("--")) el.style.setProperty(k, String(v));
    else el.style[k] = v;
  }
}

/** Append children: strings/numbers become text, nodes are appended, arrays are flattened, nullish/false skipped. */
export function append(parent, ...children) {
  for (const child of children) {
    if (child == null || child === false || child === true) continue;
    if (Array.isArray(child)) append(parent, ...child);
    else if (child instanceof Node) parent.append(child);
    else parent.append(document.createTextNode(String(child)));
  }
  return parent;
}

/** Replace all children of `parent`. */
export function replaceChildren(parent, ...children) {
  parent.replaceChildren();
  return append(parent, ...children);
}

/**
 * Create an HTML element.
 * @template {string} K
 * @param {K} tag @param {Object} [props] @param {...any} children
 * @returns {K extends keyof HTMLElementTagNameMap ? HTMLElementTagNameMap[K] : HTMLElement}
 */
export function h(tag, props = {}, ...children) {
  const el = document.createElement(tag);
  applyProps(el, props);
  return append(el, ...children);
}

/** Create an SVG element (namespaced). */
export function svg(tag, props = {}, ...children) {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [key, value] of Object.entries(props)) {
    if (value == null || value === false) continue;
    el.setAttribute(key === "className" ? "class" : key, value === true ? "" : String(value));
  }
  return append(el, ...children);
}

/** Visually hidden text that stays available to assistive technology. */
export function visuallyHidden(text) {
  return h("span", { class: "ui:sr-only" }, text);
}
