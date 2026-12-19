import { afterEach, describe, expect, it, vi } from "vitest";
import { registerTheme, getTheme, setTheme, __resetThemesForTests } from "../src/themes/theme-manager.js";
import { __resetThemeTransitionsForTests, configureThemeTransitions, coveringRadius, originPoint, resolveTransitionId, THEME_TRANSITIONS, transitionKeyframes, transitionTheme, WIPE_DIRECTIONS } from "../src/themes/theme-transitions.js";
import { ThemeSwitcher } from "../src/components/actions/theme-switcher.js";
import { configure, getConfig } from "../src/core/config.js";

/** A stand-in for document.startViewTransition that runs the callback in a microtask, like the browser. */
function fakeViewTransitions() {
  const log = [];
  /** @type {any} */ (document).startViewTransition = (callback) => {
    const entry = { skipped: false };
    log.push(entry);
    const done = Promise.resolve().then(callback);
    return { updateCallbackDone: done, ready: done, finished: done, skipTransition: () => { entry.skipped = true; } };
  };
  return log;
}
afterEach(() => {
  delete (/** @type {any} */ (document).startViewTransition);
  __resetThemeTransitionsForTests();
  __resetThemesForTests();
  document.body.innerHTML = "";
  localStorage.clear();
  vi.restoreAllMocks();
});

describe("geometry", () => {
  it("reaches the farthest corner", () => {
    expect(coveringRadius({ x: 0, y: 0 }, 300, 400)).toBe(500);
    expect(coveringRadius({ x: 150, y: 200 }, 300, 400)).toBe(250);
  });
  it("takes the origin from a pointer, an element or the centre", () => {
    expect(originPoint({ clientX: 10, clientY: 20 })).toEqual({ x: 10, y: 20 });
    expect(originPoint({ x: 3, y: 4 })).toEqual({ x: 3, y: 4 });
    expect(originPoint()).toEqual({ x: window.innerWidth / 2, y: window.innerHeight / 2 });
  });
  it("no longer has the pixel raster: the list, the switcher and a stored or configured \"pixel\" all fall back to circle", () => {
    expect(THEME_TRANSITIONS.map((t) => t.id)).toEqual(["circle", "circle-push", "anime-cut", "wipe", "fade"]);
    expect(resolveTransitionId("pixel")).toBe("circle");
    expect(resolveTransitionId("nope")).toBeUndefined();
    localStorage.setItem("anim-old", "pixel:diagonal");
    const switcher = ThemeSwitcher({ storageKey: "anim-old", showTransitions: true });
    expect([switcher.getTransition(), [...switcher.querySelectorAll("option")].some((o) => /pixel/i.test(o.textContent) || o.value === "pixel")]).toEqual(["circle", false]);
    expect(ThemeSwitcher({ transition: "pixel" }).getTransition()).toBe("circle");
    expect(() => configure({ theme: { transition: "pixel" } })).not.toThrow();
    expect(getConfig("theme").transition).toBe("circle");
    configure({ theme: { transition: "circle" } });
  });
  it("has keyframes for every transition and direction", () => {
    for (const { id } of THEME_TRANSITIONS) {
      for (const direction of WIPE_DIRECTIONS) {
        const frames = transitionKeyframes(id, { point: { x: 1, y: 1 }, width: 800, height: 600, direction, grid: 10 });
        expect(frames.new.length).toBeGreaterThan(1);
      }
    }
  });
});

describe("transitionTheme", () => {
  it("applies the theme even when nothing can animate", async () => {
    setTheme("light");
    await transitionTheme("dark", { duration: 0 });
    expect(getTheme().name).toBe("dark");
  });
  it("ends on the last choice after rapid switches and skips the earlier animations", async () => {
    const log = fakeViewTransitions();
    registerTheme("brand");
    setTheme("light");
    const all = ["dark", "brand", "light", "brand"].map((name) => transitionTheme(name));
    await Promise.all(all);
    expect(getTheme().preference).toBe("brand");
    expect(document.documentElement.getAttribute("data-theme")).toBe("brand");
    expect(log.slice(0, -1).every((entry) => entry.skipped)).toBe(true);
    expect(document.documentElement.hasAttribute("data-vui-transition")).toBe(false);
  });
  it("animates both snapshots through the Web Animations API", async () => {
    fakeViewTransitions();
    const animate = vi.fn(() => ({ cancel() {} }));
    document.documentElement.animate = animate;
    setTheme("light");
    await transitionTheme("dark", { transition: "circle-push", duration: 300 });
    expect(animate.mock.calls.map((call) => call[1].pseudoElement)).toEqual(["::view-transition-old(root)", "::view-transition-new(root)"]);
    delete document.documentElement.animate;
  });
  it("falls back to a fading layer and removes it", async () => {
    let finish;
    const animate = vi.spyOn(Element.prototype, "animate").mockImplementation(() => /** @type {any} */ ({ finished: new Promise((r) => { finish = r; }), cancel: () => finish() }));
    setTheme("light");
    const done = transitionTheme("dark");
    expect(document.querySelector(".vui-theme-layer")).not.toBeNull();
    expect(getTheme().name).toBe("dark");
    finish();
    await done;
    expect(document.querySelector(".vui-theme-layer")).toBeNull();
    expect(animate).toHaveBeenCalled();
  });
  it("rejects an unknown default", () => {
    expect(() => configureThemeTransitions({ defaultTransition: "spin" })).toThrow(/unknown theme transition/);
  });
});

describe("ThemeSwitcher", () => {
  it("shows the choice, switches and remembers the animation", async () => {
    setTheme("light");
    const onChange = vi.fn();
    const switcher = ThemeSwitcher({ storageKey: "anim", onChange, duration: 0 });
    document.body.append(switcher);
    const pressed = () => switcher.querySelector('[aria-pressed="true"]').dataset.value;
    expect(pressed()).toBe("light");
    switcher.querySelector('[data-value="dark"]').click();
    await Promise.resolve();
    expect([getTheme().preference, pressed(), onChange.mock.calls[0][0]]).toEqual(["dark", "dark", "dark"]);
    switcher.setTransition("anime-cut");
    expect(ThemeSwitcher({ storageKey: "anim" }).getTransition()).toBe("anime-cut");
  });
});
