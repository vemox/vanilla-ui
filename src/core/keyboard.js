/** Keyboard interaction patterns. */
import { listen } from "./events.js";

/**
 * Roving tabindex (WAI-ARIA composite widgets: tabs, toolbars, menus).
 * Exactly one item has tabindex=0; arrows/Home/End move focus (and optionally call `onMove`).
 * Disabled items (aria-disabled="true" or :disabled) are skipped.
 * @param {HTMLElement} container
 * @param {Object} opts
 * @param {string} opts.selector items, relative to container
 * @param {"horizontal"|"vertical"|"both"|(() => "horizontal"|"vertical"|"both")} [opts.orientation="horizontal"] a function is re-read on every key press
 * @param {boolean} [opts.loop=true]
 * @param {boolean} [opts.manageTabindex=true] set false to keep every item in the normal Tab order (e.g. accordion headers)
 * @param {(item: HTMLElement, event: KeyboardEvent) => void} [opts.onMove] called after focus moved
 * @param {import("./lifecycle.js").Disposer} disposer
 * @returns {{ setActive(item: HTMLElement): void, items(): HTMLElement[] }}
 */
export function rovingTabindex(container, { selector, orientation: orientationOption = "horizontal", loop = true, manageTabindex = true, onMove }, disposer) {
  const items = () => [...container.querySelectorAll(selector)].filter((el) => el.getAttribute("aria-disabled") !== "true" && !el.matches(":disabled"));
  const rtl = () => getComputedStyle(container).direction === "rtl";

  function setActive(item) {
    for (const el of container.querySelectorAll(selector)) el.tabIndex = el === item ? 0 : -1;
  }
  listen(disposer, container, "keydown", (event) => {
    const list = items();
    const index = list.indexOf(/** @type {HTMLElement} */ (event.target).closest(selector));
    if (index < 0) return;
    const orientation = typeof orientationOption === "function" ? orientationOption() : orientationOption;
    const next = { horizontal: [rtl() ? "ArrowRight" : "ArrowLeft", rtl() ? "ArrowLeft" : "ArrowRight"], vertical: ["ArrowUp", "ArrowDown"] };
    const prevKeys = orientation === "both" ? ["ArrowUp", "ArrowLeft"] : [next[orientation][0]];
    const nextKeys = orientation === "both" ? ["ArrowDown", "ArrowRight"] : [next[orientation][1]];
    let target;
    if (prevKeys.includes(event.key)) target = list[index - 1] ?? (loop ? list.at(-1) : list[0]);
    else if (nextKeys.includes(event.key)) target = list[index + 1] ?? (loop ? list[0] : list.at(-1));
    else if (event.key === "Home") target = list[0];
    else if (event.key === "End") target = list.at(-1);
    else return;
    event.preventDefault();
    if (manageTabindex) setActive(target);
    target.focus();
    onMove?.(target, event);
  });
  return { setActive, items };
}
