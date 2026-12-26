import { h, uid, withDefaults } from "../../core/element.js";
import { listen } from "../../core/events.js";
import { msg } from "../../core/i18n.js";
import { AppIcon } from "../../core/icons.js";
import { Disposer, defineComponent } from "../../core/lifecycle.js";
import { prefersReducedMotion } from "../../core/motion.js";
import { groupMessages } from "./conversation.js";

const nodes = (list) => list.flat().filter((v) => v != null && v !== false).map((v) => (v instanceof Node ? v : document.createTextNode(String(v))));

/**
 * A scrolling log for a conversation or any stream of entries (role="log"). It sticks to the newest entry until the reader scrolls up;
 * then new entries and growing ones (streamed text) do not move the view, and a "Jump to latest" button (with a count of new entries)
 * brings the reader back. `prepend()` adds history above without moving what the reader is looking at. Messages are grouped with
 * groupMessages() as they arrive. `destroy()` disconnects its observers.
 * @param {{ label: string, children?: any, height?: string, threshold?: number, className?: string, onReachStart?: () => void }} options
 *   `threshold`: pixels from the bottom that still count as "at the latest" (default 32). `onReachStart` runs when the reader reaches
 *   the top (load older entries there, then prepend them); it runs again only after the next prepend.
 */
export function MessageScroller(options) {
  const props = withDefaults({ height: "24rem", threshold: 32 }, options);
  const disposer = new Disposer();
  const id = uid("log");
  const content = h("div", { id: `${id}-content`, class: "vui-scroller__content" });
  const viewport = h("div", { class: "vui-scroller__viewport", role: "log", "aria-label": props.label ?? null, "aria-relevant": "additions", tabindex: "0" }, content);
  const count = h("span", { class: "vui-scroller__count" });
  const jump = h("button", { type: "button", class: "vui-scroller__jump", "aria-controls": `${id}-content`, hidden: true },
    AppIcon({ name: "arrow-down", size: 16 }), h("span", {}, msg("Jump to latest")), count);
  const root = h("div", { class: ["vui-scroller", props.className].filter(Boolean).join(" ") }, viewport, jump);
  root.style.setProperty("--vui-scroller-height", props.height);

  let stuck = true;
  let unseen = 0;
  let startArmed = true;
  let programmatic = false;
  let lastTop = 0;
  const distance = () => viewport.scrollHeight - viewport.clientHeight - viewport.scrollTop;
  let settle = 0;
  function toBottom(smooth = false) {
    // a smooth scroll fires scroll events on its way down; they must not count as the reader leaving the bottom
    if (smooth && !prefersReducedMotion() && typeof viewport.scrollTo === "function") {
      programmatic = true;
      clearTimeout(settle);
      settle = setTimeout(() => { programmatic = false; }, 1000);
      viewport.scrollTo({ top: viewport.scrollHeight, behavior: "smooth" });
    } else if (typeof viewport.scrollTo === "function") {
      // "instant" also cancels a smooth scroll still on its way to an older, shorter bottom
      viewport.scrollTo({ top: viewport.scrollHeight, behavior: "instant" });
      if (programmatic) { programmatic = false; clearTimeout(settle); }
    } else viewport.scrollTop = viewport.scrollHeight;
    if (!programmatic) lastTop = viewport.scrollTop;
    stuck = true;
    unseen = 0;
    paintJump();
  }
  disposer.add(() => clearTimeout(settle));
  function paintJump() {
    jump.hidden = stuck;
    root.dataset.stuck = String(stuck);
    count.textContent = unseen ? msg("{n} new", { n: unseen }) : "";
    count.hidden = !unseen;
  }
  listen(disposer, viewport, "scroll", () => {
    const top = viewport.scrollTop;
    const away = distance();
    if (programmatic && away <= props.threshold) { programmatic = false; clearTimeout(settle); }
    if (!programmatic) {
      // only the reader moving up detaches; content growing under a stuck view (which also fires scroll) is followed instead
      if (away <= props.threshold) { stuck = true; unseen = 0; }
      else if (top < lastTop - 1) stuck = false;
      else if (stuck) toBottom();
      paintJump();
    }
    lastTop = top;
    if (viewport.scrollTop <= props.threshold && startArmed && props.onReachStart && viewport.scrollHeight > viewport.clientHeight) {
      startArmed = false;
      props.onReachStart();
    }
  });
  listen(disposer, jump, "click", () => { toBottom(true); viewport.focus({ preventScroll: true }); });

  // follow growth (new entries, streamed text, images that load) only while stuck to the bottom
  if (typeof ResizeObserver === "function") {
    const observer = new ResizeObserver(() => { if (stuck) toBottom(); });
    observer.observe(content);
    observer.observe(viewport);
    disposer.add(() => observer.disconnect());
  }
  let prepending = false;
  if (typeof MutationObserver === "function") {
    const observer = new MutationObserver((records) => {
      if (prepending) return;
      const added = records.reduce((n, r) => n + (r.target === content ? [...r.addedNodes].filter((x) => x.nodeType === 1).length : 0), 0);
      if (!added) return;
      groupMessages(content);
      if (stuck) toBottom();
      else { unseen += added; paintJump(); }
    });
    observer.observe(content, { childList: true });
    disposer.add(() => observer.disconnect());
  }

  /** Add entries at the end (the newest). */
  function append(...items) {
    content.append(...nodes(items));
  }
  /** Add older entries at the start, keeping the entries in view where they are. */
  function prepend(...items) {
    const list = nodes(items);
    if (!list.length) return;
    prepending = true;
    viewport.setAttribute("aria-busy", "true"); // history is not news: keep the log from reading it out
    const before = viewport.scrollHeight;
    const top = viewport.scrollTop;
    content.prepend(...list);
    groupMessages(content);
    viewport.scrollTop = top + (viewport.scrollHeight - before);
    lastTop = viewport.scrollTop;
    viewport.removeAttribute("aria-busy");
    startArmed = true;
    queueMicrotask(() => { prepending = false; });
  }
  append(props.children ?? []);
  groupMessages(content);
  paintJump();
  queueMicrotask(() => { if (stuck) toBottom(); });

  return defineComponent(root, "message-scroller", disposer, {
    viewport,
    content,
    append,
    prepend,
    /** Scroll to the newest entry and stick there. */
    scrollToBottom: (smooth = false) => toBottom(smooth),
    /** True while the view follows the newest entry. */
    isStuck: () => stuck,
  });
}
