import { h } from "../../core/element.js";
import { assertProp, listen, warnUnless } from "../../core/events.js";
import { Disposer, defineComponent } from "../../core/lifecycle.js";
import { DropdownMenu } from "../overlays/menu.js";

/**
 * Application menu bar. Left/Right move between menus (also while one is open), Down/Enter open.
 * @param {{ label: string, menus: {label: string, items: object[]}[], onSelect?: Function }} options `items` as for DropdownMenu
 */
export function Menubar({ label, menus = [], onSelect } = {}) {
  menus ??= [];
  assertProp(menus.length, "Menubar needs `menus`");
  warnUnless(label, "Menubar without `label` has no accessible name");
  const disposer = new Disposer();
  const root = h("div", { role: "menubar", "aria-label": label, class: "vui-menubar" });
  const entries = menus.map((menu, i) => {
    const trigger = h("button", { type: "button", role: "menuitem", class: "vui-menubar__item", tabindex: i === 0 ? "0" : "-1" }, menu.label);
    const dropdown = DropdownMenu({ trigger, items: menu.items, label: menu.label, onSelect });
    root.append(dropdown);
    return { trigger, dropdown };
  });
  root.querySelectorAll("[data-vui=dropdown-menu]").forEach((el) => el.setAttribute("role", "none"));
  const focusAt = (i) => {
    const at = (i + entries.length) % entries.length;
    entries.forEach((e, n) => { e.trigger.tabIndex = n === at ? 0 : -1; });
    entries[at].trigger.focus();
    return entries[at];
  };
  entries.forEach(({ trigger, dropdown }, i) => {
    listen(disposer, trigger, "keydown", (event) => {
      if (event.key === "ArrowRight") focusAt(i + 1);
      else if (event.key === "ArrowLeft") focusAt(i - 1);
      else if (event.key === "Home") focusAt(0);
      else if (event.key === "End") focusAt(entries.length - 1);
      else return;
      event.preventDefault();
    });
    listen(disposer, dropdown.panel, "keydown", (event) => {
      if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
      if (event.key === "ArrowRight" && event.target.getAttribute("aria-haspopup") === "menu") return; // opens that submenu instead
      event.preventDefault();
      dropdown.close();
      focusAt(i + (event.key === "ArrowRight" ? 1 : -1)).dropdown.open();
    });
  });
  disposer.add(() => entries.forEach((e) => e.dropdown.destroy()));
  return defineComponent(root, "menubar", disposer, {});
}
