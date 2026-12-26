import { h, uid } from "../../core/element.js";
import { assertProp, listen } from "../../core/events.js";
import { AppIcon, iconFrom } from "../../core/icons.js";
import { Disposer, defineComponent } from "../../core/lifecycle.js";
import { onOutsidePress, pushLayer } from "../../core/overlay.js";

/**
 * Floating action button that fans out a few related actions.
 * @param {{ label: string, actions: {label: string, icon?: Node|string, onSelect?: () => void}[], fixed?: boolean }} options `fixed: false` keeps it in the flow
 */
export function SpeedDial({ label, actions = [], fixed = true } = {}) {
  actions ??= [];
  assertProp(label, "SpeedDial needs a `label`");
  assertProp(actions.length, "SpeedDial needs `actions`");
  const disposer = new Disposer();
  const id = uid("dial");
  const trigger = h("button", { type: "button", class: "vui-dial__trigger", "aria-label": label, "aria-expanded": "false", "aria-controls": id }, AppIcon({ name: "plus" }));
  const list = h("ul", { id, class: "vui-dial__list", hidden: true }, ...actions.map((action, i) => {
    const button = h("button", { type: "button", class: "vui-dial__action", "data-index": String(i) },
      h("span", { class: "vui-dial__text" }, action.label), h("span", { class: "vui-dial__icon", "aria-hidden": "true" }, iconFrom(action.icon) ?? action.label.slice(0, 1)));
    const item = h("li", {}, button);
    item.style.setProperty("--vui-index", String(actions.length - 1 - i));
    return item;
  }));
  const root = h("div", { class: "vui-dial", "data-fixed": String(fixed) }, list, trigger);
  let live = null;
  function close(restore = true) {
    if (!live) return;
    live.dispose();
    live = null;
    list.hidden = true;
    trigger.setAttribute("aria-expanded", "false");
    if (restore) trigger.focus();
  }
  function open() {
    if (live) return;
    live = new Disposer();
    list.hidden = false;
    trigger.setAttribute("aria-expanded", "true");
    live.add(pushLayer({ onEscape(event) { event.preventDefault(); close(); } }));
    onOutsidePress(() => [root], () => close(false), live);
    listen(live, root, "focusout", (event) => { if (event.relatedTarget && !root.contains(event.relatedTarget)) close(false); });
    list.querySelector("button").focus();
  }
  listen(disposer, trigger, "click", () => (live ? close() : open()));
  listen(disposer, list, "click", (event) => {
    const button = event.target.closest("[data-index]");
    if (!button) return;
    close();
    actions[Number(button.dataset.index)].onSelect?.();
  });
  disposer.add(() => close(false));
  return defineComponent(root, "speed-dial", disposer, { open, close: () => close(false), isOpen: () => Boolean(live) });
}
