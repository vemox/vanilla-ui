import { afterEach, describe, expect, it, vi } from "vitest";
import { Sidebar } from "../src/components/navigation/sidebar.js";

const items = () => [
  { id: "dash", label: "Dashboard", icon: "layout-dashboard", href: "/dashboard" },
  { type: "heading", label: "Work" },
  { id: "dev", label: "Development", icon: "code", children: [
    { id: "projects", label: "Projects", icon: "folder", children: [{ id: "active", label: "Active projects", href: "/projects/active", count: 120 }] },
  ] },
  { id: "ops", label: "Operations", status: "warning", children: [{ id: "logs", label: "Logs", href: "/logs" }] },
  { type: "separator" },
  { id: "off", label: "Billing", href: "/billing", disabled: true },
];
const mount = (options) => {
  const bar = Sidebar({ items: items(), ...options });
  document.body.append(bar);
  return bar;
};
const item = (bar, id) => bar.querySelector(`[data-id="${id}"]`) ?? document.querySelector(`[data-id="${id}"]`);
const key = (node, name) => node.dispatchEvent(new KeyboardEvent("keydown", { key: name, bubbles: true, cancelable: true }));
afterEach(() => {
  document.body.innerHTML = "";
  localStorage.clear();
});

describe("Sidebar", () => {
  it("opens every parent of the current page and marks it", () => {
    const bar = mount({ current: "/projects/active" });
    expect(bar.getExpanded().sort()).toEqual(["dev", "projects"]);
    expect(item(bar, "active").getAttribute("aria-current")).toBe("page");
    expect(item(bar, "dev").hasAttribute("data-active-parent")).toBe(true);
    expect(item(bar, "active").textContent).toContain("99+");
    expect(document.getElementById(item(bar, "dev").getAttribute("aria-controls")).hasAttribute("inert")).toBe(false);
    bar.setCurrent("/logs");
    expect(item(bar, "logs").getAttribute("aria-current")).toBe("page");
  });
  it("matches by prefix or by a custom rule", () => {
    expect(item(mount({ current: "/dashboard/today", match: "prefix" }), "dash").getAttribute("aria-current")).toBe("page");
    document.body.innerHTML = "";
    expect(item(mount({ current: "x", isActive: (entry) => entry.id === "logs" }), "logs").getAttribute("aria-current")).toBe("page");
  });
  it("expands several groups by default and one at a time on request", () => {
    const onToggle = vi.fn();
    const bar = mount({ onToggle });
    item(bar, "dev").click();
    item(bar, "ops").click();
    expect(bar.getExpanded().sort()).toEqual(["dev", "ops"]);
    expect(onToggle).toHaveBeenLastCalledWith("ops", true);
    const single = mount({ expand: "single" });
    single.expand("dev");
    single.expand("ops");
    expect(single.getExpanded()).toEqual(["ops"]);
  });
  it("reports navigation and ignores disabled entries", () => {
    const onNavigate = vi.fn((href, event) => event.preventDefault());
    const bar = mount({ onNavigate });
    item(bar, "off").click();
    expect(onNavigate).not.toHaveBeenCalled();
    expect(item(bar, "off").hasAttribute("href")).toBe(false);
    item(bar, "dash").click();
    expect(onNavigate).toHaveBeenCalledWith("/dashboard", expect.any(Event), expect.objectContaining({ id: "dash" }));
  });
  it("moves with the arrow keys and skips closed groups", () => {
    const bar = mount();
    item(bar, "dash").focus();
    key(document.activeElement, "ArrowDown");
    expect(document.activeElement.dataset.id).toBe("dev");
    key(document.activeElement, "ArrowDown");
    expect(document.activeElement.dataset.id).toBe("ops");
    key(document.activeElement, "ArrowUp");
    key(document.activeElement, "ArrowRight");
    key(document.activeElement, "ArrowRight");
    expect(document.activeElement.dataset.id).toBe("projects");
    key(document.activeElement, "ArrowLeft");
    expect(document.activeElement.dataset.id).toBe("dev");
    key(document.activeElement, "ArrowLeft");
    expect(bar.getExpanded()).toEqual([]);
  });
  it("opens a fly-out from the rail and closes it with Escape, returning focus", () => {
    const bar = mount({ collapsed: true });
    const dev = item(bar, "dev");
    dev.click();
    const flyout = document.querySelector(".vui-sidebar-flyout");
    expect(flyout.getAttribute("aria-label")).toBe("Development");
    flyout.querySelector('[data-id="projects"]').click();
    expect(flyout.querySelector('[data-id="projects"]').getAttribute("aria-expanded")).toBe("true");
    key(document.body, "Escape");
    expect(document.querySelector(".vui-sidebar-flyout")).toBeNull();
    expect(document.activeElement).toBe(dev);
    expect(dev.getAttribute("aria-expanded")).toBe("false");
  });
  it("remembers collapse and open groups", () => {
    const first = mount({ persistKey: "t" });
    first.expand("ops");
    first.querySelector(".vui-sidebar__toggle").click();
    const second = mount({ persistKey: "t" });
    expect([second.isCollapsed(), second.getExpanded()]).toEqual([true, ["ops"]]);
  });
  it("keeps the older items/badge shape and survives bad stored data", () => {
    localStorage.setItem("vui-sidebar:bad", "{nope");
    const bar = mount({ persistKey: "bad", items: [{ label: "G", items: [{ label: "B", href: "#b", badge: 3 }] }], current: "#b" });
    expect(bar.querySelector("[aria-current=page]").textContent).toContain("3");
  });
  it("leaves nothing behind when destroyed with a fly-out open", () => {
    const bar = mount({ collapsed: true });
    item(bar, "dev").click();
    bar.destroy();
    expect(document.body.innerHTML).toBe("");
  });
});
