/**
 * The editable DOM of a document, and the translation between DOM selection and model positions. Every editable field carries
 * `data-field`; unchanged blocks keep their nodes.
 */
import { msg } from "../../core/i18n.js";
import { h } from "../../core/element.js";
import { AppIcon } from "../../core/icons.js";
import { HEADINGS } from "./model.js";
import { renderInlines } from "./inline.js";

/** Put a field's runs into its element. A trailing filler <br> keeps empty lines clickable. */
export function renderField(element, content) {
  const code = element.tagName === "CODE" && element.parentElement?.tagName === "PRE";
  element.replaceChildren(renderInlines(content, { breaks: !code }));
  const text = content.at(-1)?.text;
  if (!text || text.endsWith("\n")) element.append(h("br", { "data-filler": true }));
  element.toggleAttribute("data-blank", !text);
}

export const formatSize = (bytes) => {
  if (!Number.isFinite(bytes) || bytes < 0) return "";
  if (bytes < 1024) return `${bytes} B`;
  const units = ["kB", "MB", "GB"];
  let value = bytes;
  let unit = -1;
  do { value /= 1024; unit += 1; } while (value >= 1024 && unit < units.length - 1);
  return `${value < 10 ? value.toFixed(1) : Math.round(value)} ${units[unit]}`;
};

const field = (tag, key, content, attributes = {}) => {
  const element = h(tag, { ...attributes, "data-field": key });
  renderField(element, content);
  return element;
};

function renderBlock(item, { editable, uploads }) {
  const id = item.id;
  const align = item.align ? { "data-align": item.align } : {};
  if (item.type === "p" || HEADINGS.includes(item.type)) return field(item.type, id, item.content, { "data-block": id, ...align });
  if (item.type === "quote") return field("blockquote", id, item.content, { "data-block": id, ...align });
  if (item.type === "code") {
    const code = h("code", { "data-field": id, spellcheck: "false" });
    const pre = h("pre", { "data-block": id, "data-language": item.language }, code);
    renderField(code, item.content);
    return pre;
  }
  if (item.type === "li") {
    const box = item.kind === "task"
      ? h("span", { class: "vui-rte__check", contenteditable: "false" }, h("input", { type: "checkbox", class: "vui-checkbox", "data-check": id, "aria-label": msg("Done"), checked: item.checked, disabled: !editable }))
      : null;
    return h("li", { "data-block": id, "data-checked": item.kind === "task" ? String(Boolean(item.checked)) : null }, box, field("span", id, item.content, { class: "vui-rte__text" }));
  }
  const object = (children, attributes = {}) => h("div", { "data-block": id, contenteditable: "false", ...attributes }, ...children);
  if (item.type === "hr") return object([h("hr")], { class: "vui-rte__object vui-rte__hr", "data-object": "hr" });
  if (item.type === "image") {
    const image = h("img", { src: item.src, alt: item.alt, draggable: "false" });
    const caption = item.caption ? field("figcaption", `${id}:cap`, item.caption, { contenteditable: String(editable), tabindex: "-1" }) : null;
    return h("figure", { "data-block": id, "data-object": "image", class: "vui-rte__object", contenteditable: "false", "data-width": item.width, ...align }, image, caption);
  }
  if (item.type === "file") {
    return object([AppIcon({ name: "file" }), h("span", { class: "vui-rte__filename" }, item.name), h("span", { class: "vui-rte__filesize" }, formatSize(item.size))],
      { class: "vui-rte__object vui-rte__file", "data-object": "file" });
  }
  if (item.type === "upload") return uploads(item);
  // table
  const rows = item.rows.map((row, r) => h("tr", {}, ...row.map((cell, c) => field(cell.head ? "th" : "td", `${id}:${r}:${c}`, cell.content, { contenteditable: String(editable), tabindex: "-1" }))));
  const caption = item.caption ? field("caption", `${id}:cap`, item.caption, { contenteditable: String(editable), tabindex: "-1" }) : null;
  return h("div", { "data-block": id, class: "vui-rte__tablewrap", contenteditable: "false" }, h("table", {}, caption, h("tbody", {}, ...rows)));
}

/**
 * @param {HTMLElement} root @param {{ editable: () => boolean, uploads: (item: any) => HTMLElement }} options
 */
export function createView(root, { editable, uploads }) {
  let cache = new WeakMap();
  const nodeFor = (item) => {
    if (item.type === "upload") return uploads(item);
    let node = cache.get(item);
    if (!node) {
      node = renderBlock(item, { editable: editable(), uploads });
      cache.set(item, node);
    }
    return node;
  };

  function render(doc) {
    const nodes = [];
    const stack = []; // open lists: { list, level, kind, li }
    for (const item of doc) {
      if (item.type !== "li") {
        stack.length = 0;
        nodes.push(nodeFor(item));
        continue;
      }
      while (stack.length && (stack.at(-1).level > item.level || (stack.at(-1).level === item.level && stack.at(-1).kind !== item.kind))) stack.pop();
      if (!stack.length || stack.at(-1).level < item.level) {
        const list = h(item.kind === "ordered" ? "ol" : "ul", { "data-task": item.kind === "task" });
        if (stack.length) stack.at(-1).li.append(list);
        else nodes.push(list);
        stack.push({ list, level: item.level, kind: item.kind, li: null });
      }
      const li = nodeFor(item);
      // a reused item may still hold the sublist of the previous render
      for (const old of li.querySelectorAll(":scope > ul, :scope > ol")) old.remove();
      stack.at(-1).list.append(li);
      stack.at(-1).li = li;
    }
    root.replaceChildren(...nodes);
  }

  const fieldElement = (key) => root.querySelector(`[data-field="${key}"]`);

  return {
    render,
    fieldElement,
    reset() { cache = new WeakMap(); },
    /** Update one block in place after typing: its node stays, so the caret and IME are not disturbed. */
    patch(item, key, content) {
      const node = cache.get(item.previous);
      if (node) cache.set(item.next, node);
      const element = fieldElement(key);
      if (element) renderField(element, content);
    },
    /** Remember that `node` now stands for a new block object whose DOM is already right. */
    adopt(previous, next) {
      const node = cache.get(previous);
      if (node) cache.set(next, node);
    },
  };
}

/* ---- selection ---- */
const fieldOf = (root, node) => {
  const element = node.nodeType === 1 ? node : node.parentElement;
  const found = element?.closest("[data-field]");
  return found && root.contains(found) ? found : null;
};

/** Offset of a DOM point inside a field, counting <br> as one character and ignoring the filler. */
export function offsetOf(element, node, offset) {
  let total = 0;
  let found = false;
  const walk = (current) => {
    if (found) return;
    if (current === node) {
      if (current.nodeType === 3) { total += offset; found = true; return; }
      const children = [...current.childNodes];
      for (let i = 0; i < Math.min(offset, children.length); i += 1) count(children[i]);
      found = true;
      return;
    }
    if (current.nodeType === 3) total += current.textContent.length;
    else if (current.tagName === "BR") total += current.hasAttribute("data-filler") ? 0 : 1;
    else for (const child of current.childNodes) walk(child);
  };
  const count = (child) => {
    if (child.nodeType === 3) total += child.textContent.length;
    else if (child.tagName === "BR") total += child.hasAttribute("data-filler") ? 0 : 1;
    else for (const next of child.childNodes) count(next);
  };
  walk(element);
  return total;
}

export function pointAt(element, offset) {
  let left = offset;
  const walk = (current) => {
    const children = current.childNodes;
    for (let i = 0; i < children.length; i += 1) {
      const child = children[i];
      if (child.nodeType === 3) {
        if (left <= child.textContent.length) return [child, left];
        left -= child.textContent.length;
      } else if (child.tagName === "BR") {
        if (left === 0) return [current, i];
        if (!child.hasAttribute("data-filler")) left -= 1;
      } else {
        const inside = walk(child);
        if (inside) return inside;
      }
    }
    return null;
  };
  return walk(element) ?? [element, element.childNodes.length];
}

/** A DOM point as a model position, or null when it is outside every field. */
export function positionFrom(root, node, offset) {
  if (!node || !root.contains(node)) return null;
  let element = fieldOf(root, node);
  if (element) return { key: element.dataset.field, offset: offsetOf(element, node, offset) };
  // between blocks (select all, triple click): take the nearest field on the side the point faces
  const fields = [...root.querySelectorAll("[data-field]")];
  const range = document.createRange();
  range.setStart(node, offset);
  range.collapse(true);
  element = fields.find((f) => {
    const probe = document.createRange();
    probe.selectNodeContents(f);
    return range.compareBoundaryPoints(Range.START_TO_START, probe) <= 0;
  });
  if (element) return { key: element.dataset.field, offset: 0 };
  const last = fields.at(-1);
  return last ? { key: last.dataset.field, offset: offsetOf(last, last, last.childNodes.length) } : null;
}

export function readSelection(root) {
  const selection = document.getSelection();
  if (!selection || !selection.rangeCount || !selection.anchorNode) return null;
  const anchor = positionFrom(root, selection.anchorNode, selection.anchorOffset);
  const focus = positionFrom(root, selection.focusNode, selection.focusOffset);
  return anchor && focus ? { anchor, focus } : null;
}

export function writeSelection(root, value) {
  if (!value) return;
  const point = (position) => {
    const element = root.querySelector(`[data-field="${position.key}"]`);
    return element ? pointAt(element, position.offset) : null;
  };
  const anchor = point(value.anchor);
  const focus = point(value.focus);
  const selection = document.getSelection();
  if (!anchor || !focus || !selection) return;
  if (typeof selection.setBaseAndExtent === "function") selection.setBaseAndExtent(anchor[0], anchor[1], focus[0], focus[1]);
  else {
    const range = document.createRange();
    range.setStart(anchor[0], anchor[1]);
    range.setEnd(focus[0], focus[1]);
    selection.removeAllRanges();
    selection.addRange(range);
  }
}
