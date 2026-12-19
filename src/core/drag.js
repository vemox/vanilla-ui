/**
 * Pointer dragging shared by everything that reorders: threshold before it starts (so clicks stay clicks), pointer capture,
 * auto-scroll near the edges of the scrolling ancestors, Escape to cancel, and one cleanup path.
 */

const EDGE = 48; // px from an edge where auto-scroll begins
const SPEED = 16; // px per frame at the very edge

/** Scroll speed for a pointer at `position` inside [start, end]: negative near the start, positive near the end. */
export function edgeSpeed(position, start, end, edge = EDGE, speed = SPEED) {
  const size = Math.min(edge, (end - start) / 3);
  if (size <= 0) return 0;
  if (position < start + size) return -Math.ceil(speed * Math.min(1, (start + size - position) / size));
  if (position > end - size) return Math.ceil(speed * Math.min(1, (position - (end - size)) / size));
  return 0;
}

function scrollers(element) {
  const list = [];
  for (let el = element; el && el !== document.body && el !== document.documentElement; el = el.parentElement) {
    const style = getComputedStyle(el);
    if (/(auto|scroll)/.test(`${style.overflowX} ${style.overflowY}`)) list.push(el);
  }
  list.push(document.scrollingElement ?? document.documentElement);
  return list;
}

/**
 * Track a drag that begins with `event` (a primary-button pointerdown).
 * @param {PointerEvent} event
 * @param {{ threshold?: number, container?: Element, onStart?: (point: {x:number,y:number}) => void, onMove: (point: {x:number,y:number}) => void,
 *   onDrop: (point: {x:number,y:number}) => void, onCancel?: () => void }} handlers
 * @returns {() => void} cancels the drag
 */
export function startDrag(event, { threshold = 4, container, onStart, onMove, onDrop, onCancel }) {
  if (event.button > 0) return () => {};
  const target = /** @type {Element} */ (event.currentTarget ?? event.target);
  const origin = { x: event.clientX, y: event.clientY };
  const point = { ...origin };
  const list = scrollers(container ?? target);
  let started = false;
  let done = false;
  let frame = 0;

  function autoscroll() {
    let moved = false;
    for (const el of list) {
      const page = el === document.scrollingElement || el === document.documentElement;
      const box = page ? { left: 0, top: 0, right: window.innerWidth, bottom: window.innerHeight } : el.getBoundingClientRect();
      const dx = edgeSpeed(point.x, box.left, box.right);
      const dy = edgeSpeed(point.y, box.top, box.bottom);
      if (!dx && !dy) continue;
      const before = [el.scrollLeft, el.scrollTop];
      el.scrollLeft += dx;
      el.scrollTop += dy;
      moved = el.scrollLeft !== before[0] || el.scrollTop !== before[1];
      if (moved) break;
    }
    if (moved) onMove({ ...point });
    frame = requestAnimationFrame(autoscroll);
  }
  function move(e) {
    if (e.pointerId !== event.pointerId) return;
    point.x = e.clientX;
    point.y = e.clientY;
    if (!started) {
      if (Math.hypot(point.x - origin.x, point.y - origin.y) < threshold) return;
      started = true;
      document.documentElement.setAttribute("data-vui-dragging", "");
      onStart?.({ ...point });
      frame = requestAnimationFrame(autoscroll);
    }
    e.preventDefault();
    onMove({ ...point });
  }
  function end(drop) {
    if (done) return;
    done = true;
    cancelAnimationFrame(frame);
    document.removeEventListener("pointermove", move, true);
    document.removeEventListener("pointerup", up, true);
    document.removeEventListener("pointercancel", cancel, true);
    document.removeEventListener("keydown", key, true);
    document.documentElement.removeAttribute("data-vui-dragging");
    if (!started) return;
    if (drop) {
      // the click that follows a drag must not activate whatever is under the pointer
      const swallow = (e) => { e.stopPropagation(); e.preventDefault(); };
      document.addEventListener("click", swallow, true);
      setTimeout(() => document.removeEventListener("click", swallow, true), 0);
      onDrop({ ...point });
    } else onCancel?.();
  }
  const up = (e) => { if (e.pointerId === event.pointerId) end(true); };
  const cancel = (e) => { if (e.pointerId === event.pointerId) end(false); };
  const key = (e) => {
    if (e.key !== "Escape") return;
    e.preventDefault();
    e.stopPropagation();
    end(false);
  };
  document.addEventListener("pointermove", move, true);
  document.addEventListener("pointerup", up, true);
  document.addEventListener("pointercancel", cancel, true);
  document.addEventListener("keydown", key, true);
  return () => end(false);
}

/** Move the item at `from` so that it ends up at index `to`. Returns a new array. */
export function moveItem(list, from, to) {
  const next = list.slice();
  const [item] = next.splice(from, 1);
  next.splice(Math.max(0, Math.min(next.length, to)), 0, item);
  return next;
}
