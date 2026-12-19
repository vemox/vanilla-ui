/**
 * The "travelling selection": measures the selected item inside a container and publishes its box as CSS custom properties, so that
 * one pseudo-element can glide from the old selection to the new one (see `[data-indicator]` in styles/motion.css).
 * Purely decorative: without it (no layout, hidden, or no ResizeObserver) the selected item keeps its own static style.
 *
 * @param {HTMLElement} container positioned element that holds the items
 * @param {() => Element | null} selected returns the selected item
 * @param {import("./lifecycle.js").Disposer} disposer
 * @returns {() => void} call after the selection or the items change
 */
export function slidingIndicator(container, selected, disposer) {
  function update() {
    const item = selected();
    if (!item || !(item instanceof HTMLElement) || !item.offsetWidth) {
      container.removeAttribute("data-indicator");
      return;
    }
    let x = 0;
    let y = 0;
    for (let node = item; node && node !== container; node = node.offsetParent) {
      x += node.offsetLeft;
      y += node.offsetTop;
    }
    container.style.setProperty("--vui-ind-x", `${x}px`);
    container.style.setProperty("--vui-ind-y", `${y}px`);
    container.style.setProperty("--vui-ind-w", `${item.offsetWidth}px`);
    container.style.setProperty("--vui-ind-h", `${item.offsetHeight}px`);
    container.setAttribute("data-indicator", "");
  }
  if (typeof ResizeObserver !== "undefined") {
    const observer = new ResizeObserver(update); // also fires once the container first gets a size
    observer.observe(container);
    disposer.add(() => observer.disconnect());
  }
  return update;
}
