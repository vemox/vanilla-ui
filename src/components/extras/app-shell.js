import { append, h, uid } from "../../core/element.js";
import { assertProp, listen } from "../../core/events.js";
import { msg } from "../../core/i18n.js";
import { Disposer, defineComponent } from "../../core/lifecycle.js";

/**
 * Page frame with header, sidebar and main area. On narrow screens the sidebar is opened with a button.
 * @param {{ header?: any, sidebar: any, main: any, sidebarLabel?: string, className?: string }} options
 */
export function AppShell({ header, sidebar, main, sidebarLabel = msg("Sidebar"), className } = {}) {
  assertProp(sidebar && main, "AppShell needs `sidebar` and `main`");
  const disposer = new Disposer();
  const id = uid("shell");
  const toggle = h("button", { type: "button", class: "vui-affix vui-shell__toggle", "aria-expanded": "false", "aria-controls": id }, msg("Menu"));
  const bar = h("header", { class: "vui-shell__header" }, toggle);
  const aside = h("aside", { id, class: "vui-shell__sidebar", "aria-label": sidebarLabel });
  const body = h("div", { class: "vui-shell__main", tabindex: "-1" });
  append(bar, header);
  append(aside, sidebar);
  append(body, main);
  const root = h("div", { class: ["vui-shell", className] }, bar, aside, body);
  const set = (open) => { root.toggleAttribute("data-open", open); toggle.setAttribute("aria-expanded", String(open)); };
  listen(disposer, toggle, "click", () => set(!root.hasAttribute("data-open")));
  listen(disposer, aside, "click", (event) => { if (event.target.closest("a[href]")) set(false); });
  listen(disposer, root, "keydown", (event) => { if (event.key === "Escape" && root.hasAttribute("data-open")) { event.preventDefault(); set(false); toggle.focus(); } });
  return defineComponent(root, "app-shell", disposer, { main: body, setSidebarOpen: set });
}
