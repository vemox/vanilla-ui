/** The editor's chrome: toolbar, floating selection toolbar, slash menu and the small popover forms. */
import { msg } from "../../core/i18n.js";
import { h, uid } from "../../core/element.js";
import { keepNativeMenuOff, listen } from "../../core/events.js";
import { AppIcon } from "../../core/icons.js";
import { rovingTabindex } from "../../core/keyboard.js";
import { pushLayer, onOutsidePress } from "../../core/overlay.js";
import { createFloating } from "../../core/position.js";
import { Disposer } from "../../core/lifecycle.js";

const buttonFor = (tool, attributes = {}) => h("button", {
  type: "button", class: "vui-editor__tool", "data-command": tool.id, "aria-label": tool.label, "data-shortcut": tool.shortcut ?? null,
  "aria-pressed": tool.toggle ? "false" : null, "aria-haspopup": tool.menu ? "menu" : null, ...attributes,
}, tool.icon ? AppIcon({ name: tool.icon }) : h("span", { class: "vui-editor__letter", "data-letter": tool.id, "aria-hidden": "true" }, tool.text ?? ""),
  tool.menu && tool.id !== "more" ? AppIcon({ name: "chevron-down", className: "vui-editor__caret" }) : null);

/** @param {any[][]} groups @param {{ label: string, controls: string, disabled: boolean }} options */
export function createToolbar(groups, { label, controls, disabled }, disposer) {
  let index = 0;
  const bar = h("div", { role: "toolbar", "aria-label": label, "aria-controls": controls, class: "vui-editor__toolbar" },
    ...groups.filter((g) => g.length).map((group) => h("div", { class: "vui-editor__group" }, ...group.map((tool) => {
      const button = buttonFor(tool, { "data-tool": String(index), tabindex: index === 0 ? "0" : "-1" });
      index += 1;
      button.disabled = disabled;
      return button;
    }))));
  rovingTabindex(bar, { selector: "[data-tool]" }, disposer);
  watchOverflow(bar, disposer);
  return bar;
}

/** Marks a scrolling toolbar with data-more-start / data-more-end so CSS can fade the edge that hides tools. */
function watchOverflow(bar, disposer) {
  const update = () => {
    const max = bar.scrollWidth - bar.clientWidth;
    const at = Math.abs(bar.scrollLeft);
    bar.toggleAttribute("data-more-start", max > 1 && at > 1);
    bar.toggleAttribute("data-more-end", max > 1 && at < max - 1);
  };
  listen(disposer, bar, "scroll", update, { passive: true });
  if (typeof ResizeObserver === "function") {
    const observer = new ResizeObserver(update);
    observer.observe(bar);
    disposer.add(() => observer.disconnect());
  }
  // keep the focused tool in view when the arrow keys move past the visible part
  listen(disposer, bar, "focusin", (event) => event.target.scrollIntoView?.({ block: "nearest", inline: "nearest" }));
}

/**
 * One tooltip for every tool inside `container`: the tool's name and its shortcut. It appears after a short hover or at
 * once on keyboard focus, and is tied to the tool with aria-describedby while it shows.
 */
export function attachTooltips(container, context, disposer) {
  const id = uid("rte-tip");
  const tip = h("div", { id, role: "tooltip", class: "vui-rte__tip" });
  let anchor = null;
  let timer = null;
  const floating = createFloating({ anchor: { getBoundingClientRect: () => anchor?.getBoundingClientRect() ?? new DOMRect() }, floating: tip, placement: "top", offset: 6, portalContext: context });
  disposer.add(() => { clearTimeout(timer); floating.destroy(); });
  const hide = () => {
    clearTimeout(timer);
    if (anchor?.getAttribute("aria-describedby") === id) anchor.removeAttribute("aria-describedby");
    anchor = null;
    if (floating.isShown()) floating.hide();
  };
  const show = (button) => {
    anchor = button;
    tip.replaceChildren(h("span", {}, button.getAttribute("aria-label")), ...(button.dataset.shortcut ? [h("kbd", {}, button.dataset.shortcut)] : []));
    button.setAttribute("aria-describedby", id);
    floating.show();
    floating.update();
  };
  const toolOf = (event) => event.target.closest?.("button.vui-editor__tool");
  listen(disposer, container, "pointerover", (event) => {
    const button = toolOf(event);
    if (!button || button === anchor || event.pointerType === "touch") return;
    hide();
    timer = setTimeout(() => show(button), 450);
  });
  listen(disposer, container, "pointerleave", hide);
  listen(disposer, container, "pointerdown", hide);
  listen(disposer, container, "focusin", (event) => {
    const button = toolOf(event);
    let keyboard = false;
    try { keyboard = button?.matches(":focus-visible") ?? false; } catch { /* an engine without :focus-visible shows no tooltip on focus */ }
    if (button && keyboard) { hide(); show(button); }
  });
  listen(disposer, container, "focusout", hide);
  listen(disposer, container, "keydown", (event) => { if (event.key === "Escape" && floating.isShown()) hide(); });
  return { hide };
}

export const createButtons = (tools) => tools.map((tool) => buttonFor(tool));

/** A floating bar above the current selection. */
export function createBubble(tools, label, disposer, context, boundary) {
  const panel = h("div", { role: "toolbar", "aria-label": label, class: "vui-rte__bubble" }, ...createButtons(tools));
  let rect = null;
  // Inside the writing area: near its top edge the bar flips below the selection instead of covering the toolbar.
  const floating = createFloating({ anchor: { getBoundingClientRect: () => rect }, floating: panel, placement: "top", offset: 8, portalContext: context, boundary });
  disposer.add(() => floating.destroy());
  return {
    panel,
    show(next) {
      rect = next;
      floating.show();
      floating.update();
    },
    hide: () => floating.hide(),
    isShown: () => floating.isShown(),
  };
}

/** The list opened by typing "/": the editor keeps focus, so the choice is driven by `handleKey`. */
export function createSlashMenu({ context, onPick }, disposer) {
  const id = uid("slash");
  const panel = h("div", { id, role: "listbox", "aria-label": msg("Insert"), class: "vui-rte__slash" });
  keepNativeMenuOff(disposer, panel);
  let rect = null;
  let items = [];
  let active = 0;
  const floating = createFloating({ anchor: { getBoundingClientRect: () => rect }, floating: panel, placement: "bottom-start", offset: 4, portalContext: context, constrainHeight: true });
  disposer.add(() => floating.destroy());

  function paint() {
    [...panel.children].forEach((el, i) => el.setAttribute("aria-selected", String(i === active)));
    const current = panel.children[active];
    if (current) {
      context.setAttribute("aria-activedescendant", current.id);
      current.scrollIntoView?.({ block: "nearest" });
    }
  }
  function close() {
    if (!floating.isShown()) return;
    floating.hide();
    context.removeAttribute("aria-activedescendant");
    context.removeAttribute("aria-controls");
  }
  listen(disposer, panel, "mousedown", (event) => event.preventDefault());
  listen(disposer, panel, "click", (event) => {
    const option = event.target.closest("[role=option]");
    if (option) onPick(items[Number(option.dataset.index)]);
  });
  return {
    panel,
    show(list, next) {
      if (!list.length) return close();
      items = list;
      rect = next;
      active = 0;
      panel.replaceChildren(...items.map((item, i) => h("div", { role: "option", id: `${id}-${i}`, class: "vui-rte__option", "data-index": String(i) },
        h("span", { class: "vui-rte__optionicon", "aria-hidden": "true" }, item.icon ? AppIcon({ name: item.icon }) : item.glyph ?? ""),
        h("span", { class: "vui-rte__optionlabel" }, item.label),
        item.hint ? h("kbd", { class: "vui-rte__optionhint", "aria-hidden": "true" }, item.hint) : null)));
      floating.show();
      floating.update();
      context.setAttribute("aria-controls", id);
      paint();
    },
    close,
    isOpen: () => floating.isShown(),
    /** @returns {boolean} true when the key was used */
    handleKey(event) {
      if (!floating.isShown()) return false;
      if (event.key === "ArrowDown") active = (active + 1) % items.length;
      else if (event.key === "ArrowUp") active = (active - 1 + items.length) % items.length;
      else if (event.key === "Enter" || event.key === "Tab") onPick(items[active]);
      else if (event.key === "Escape") close();
      else return false;
      event.preventDefault();
      event.stopPropagation();
      if (event.key.startsWith("Arrow")) paint();
      return true;
    },
  };
}

/**
 * A small form in a floating panel (link address, image address, ...). Enter submits, Escape and outside presses cancel.
 * @param {{ context: Element, rect: DOMRect|object, label: string, fields: { name: string, label: string, value?: string, type?: string, placeholder?: string }[],
 *   actions: { label: string, primary?: boolean, run(values: Record<string, string>): (void|boolean) }[], onClose?: () => void }} options
 */
export function openForm({ context, rect, label, fields, actions, onClose }) {
  const disposer = new Disposer();
  const inputs = fields.map((f) => {
    const input = h("input", { class: "vui-control vui-rte__input", type: f.type ?? "text", name: f.name, placeholder: f.placeholder, id: uid("rte-field") });
    input.value = f.value ?? "";
    return input;
  });
  const buttons = actions.map((a) => h("button", { type: "button", class: "vui-rte__smallbutton", "data-primary": a.primary }, a.label));
  const error = h("p", { class: "vui-rte__formerror", role: "alert" });
  const panel = h("div", { role: "dialog", "aria-label": label, class: "vui-rte__popover" },
    ...fields.map((f, i) => h("label", { class: "vui-rte__formfield", for: inputs[i].id }, h("span", {}, f.label), inputs[i])),
    error, h("div", { class: "vui-rte__formactions" }, ...buttons));
  const floating = createFloating({ anchor: { getBoundingClientRect: () => rect }, floating: panel, placement: "bottom-start", offset: 6, portalContext: context });
  let open = true;
  function close(reason) {
    if (!open) return;
    open = false;
    disposer.dispose();
    floating.destroy();
    onClose?.(reason);
  }
  const values = () => Object.fromEntries(fields.map((f, i) => [f.name, inputs[i].value]));
  const perform = (action) => {
    const result = action.run(values());
    if (typeof result === "string") error.textContent = result; // a message keeps the form open
    else close("done");
  };
  buttons.forEach((button, i) => listen(disposer, button, "click", () => perform(actions[i])));
  listen(disposer, panel, "keydown", (event) => {
    if (event.key === "Enter" && event.target.tagName === "INPUT") {
      event.preventDefault();
      perform(actions.find((a) => a.primary) ?? actions[0]);
    }
  });
  listen(disposer, panel, "input", () => { error.textContent = ""; }); // the message was about what is no longer there
  disposer.add(pushLayer({ onEscape(event) { event.preventDefault(); close("escape"); } }));
  onOutsidePress(() => [panel], () => close("outside"), disposer);
  floating.show();
  floating.update();
  inputs[0]?.focus();
  return { close, panel };
}
