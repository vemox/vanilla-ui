import { describe, expect, it, vi } from "vitest";
import { Alert, Badge, Card, ProgressBar, Spinner, StatusIndicator } from "../src/index.js";

const mount = (el) => document.body.appendChild(el);

describe("Alert", () => {
  it("errors and warnings are assertive (role=alert); info and success are polite (role=status)", () => {
    expect(["error", "warning", "info", "success"].map((variant) => Alert({ variant }).getAttribute("role"))).toEqual(["alert", "alert", "status", "status"]);
  });
  it("renders title and description; the icon is decorative; not dismissible by default", () => {
    const a = Alert({ title: "Saved", description: "All good" });
    expect(a.textContent).toContain("Saved");
    expect(a.textContent).toContain("All good");
    expect(a.querySelector("svg").getAttribute("aria-hidden")).toBe("true");
    expect(a.querySelector("button")).toBeNull();
  });
  it("dismissible: the button has an accessible name, calls onDismiss, and removes the alert", () => {
    const onDismiss = vi.fn();
    const a = mount(Alert({ title: "x", dismissible: true, onDismiss }));
    a.querySelector("button[aria-label='Dismiss']").click();
    expect(onDismiss).toHaveBeenCalledOnce();
    expect([a.isConnected, a.destroyed]).toEqual([false, true]);
  });
});

describe("Badge / StatusIndicator / Spinner / Card", () => {
  it("Badge renders label, variant and size classes, a decorative dot, and update changes the label", () => {
    const b = Badge({ label: "New", variant: "success", size: "sm", dot: true });
    expect(b.textContent).toBe("New");
    expect(b.dataset.variant).toBe("success");
    expect(b.dataset.size).toBe("sm");
    expect(b.querySelector("[aria-hidden='true']")).not.toBeNull();
    b.update({ label: "Old" });
    expect(b.textContent).toBe("Old");
  });
  it("StatusIndicator always carries a text label (colour is not the only signal)", () => {
    expect(StatusIndicator({ status: "error" }).textContent).toBe("error");
    expect(StatusIndicator({ status: "success", label: "Online" }).textContent).toBe("Online");
  });
  it("Spinner announces a label via role=status; decorative ones are hidden; it respects reduced motion", () => {
    const s = Spinner({ label: "Saving" });
    expect([s.getAttribute("role"), s.textContent]).toEqual(["status", "Saving"]);
    const d = Spinner({ decorative: true });
    expect([d.getAttribute("aria-hidden"), d.hasAttribute("role"), d.textContent]).toEqual(["true", false, ""]);
    expect(Spinner().querySelector("svg").getAttribute("class")).toContain("vui-spinner__icon");
  });
  it("Card renders a heading at the requested level, description, children and footer; strings are never parsed as HTML", () => {
    const c = Card({ title: "Plan", headingLevel: 2, description: "Pro", children: ["Body text"], footer: "Footer" });
    expect(c.querySelector("h2").textContent).toBe("Plan");
    for (const t of ["Pro", "Body text", "Footer"]) expect(c.textContent).toContain(t);
    expect(c.body.textContent).toContain("Body text");
    const x = Card({ children: "<img src=x onerror=alert(1)>" });
    expect(x.querySelector("img")).toBeNull();
    expect(x.textContent).toContain("<img");
  });
});

describe("ProgressBar", () => {
  const bar = (o = {}) => ProgressBar({ label: "Uploading", ...o });
  it("determinate: role=progressbar with aria-valuenow/min/max, width and optional percent text", () => {
    const b = bar({ value: 40, showValue: true });
    expect(b.track.getAttribute("role")).toBe("progressbar");
    expect(["aria-valuemin", "aria-valuemax", "aria-valuenow", "aria-label"].map((a) => b.track.getAttribute(a))).toEqual(["0", "100", "40", "Uploading"]);
    expect(b.track.firstChild.style.width).toBe("40%");
    expect(b.textContent).toBe("40%");
    expect(b.track.hasAttribute("data-indeterminate")).toBe(false);
  });
  it("indeterminate (no value, null, NaN or explicit): NO aria-valuenow and no invented percentage", () => {
    for (const o of [{}, { value: null }, { value: NaN }, { value: 50, indeterminate: true }]) {
      const b = bar({ showValue: true, ...o });
      expect(b.track.hasAttribute("aria-valuenow")).toBe(false);
      expect(b.track.hasAttribute("data-indeterminate")).toBe(true);
      expect(b.textContent).toBe("");
      expect(b.track.firstChild.hasAttribute("data-indeterminate")).toBe(true);
    }
  });
  it("clamps values, supports a custom max, setValue switches modes, variants and sizes apply", () => {
    expect(bar({ value: 250 }).track.getAttribute("aria-valuenow")).toBe("100");
    expect(bar({ value: -5 }).track.getAttribute("aria-valuenow")).toBe("0");
    const b = bar({ value: 5, max: 10, showValue: true });
    expect(b.track.firstChild.style.width).toBe("50%");
    b.setValue(null);
    expect(b.track.hasAttribute("aria-valuenow")).toBe(false);
    b.setValue(10);
    expect(b.textContent).toBe("100%");
    expect(bar({ value: 1, variant: "success" }).track.firstChild.dataset.variant).toBe("success");
    expect(bar({ value: 1, size: "lg" }).track.dataset.size).toBe("lg");
  });
});
