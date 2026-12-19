import { h } from "../../core/element.js";
import { assertProp, warnUnless } from "../../core/events.js";
import { msg } from "../../core/i18n.js";
import { Disposer, defineComponent } from "../../core/lifecycle.js";

/**
 * Counts down to `until`, or for `seconds`. Screen readers are told only when it finishes.
 * @param {{ until?: string|number|Date, seconds?: number, label?: string, onDone?: () => void }} options
 */
export function Countdown({ until, seconds, label = msg("Time left"), onDone } = {}) {
  assertProp(until != null || seconds >= 0, "Countdown needs `until` or `seconds`");
  warnUnless(label, "Countdown without `label` has no accessible name");
  const disposer = new Disposer();
  let end = until != null ? new Date(until).getTime() : Date.now() + seconds * 1000;
  assertProp(Number.isFinite(end), "Countdown `until` is not a valid date");
  const clock = h("span", { class: "vui-countdown__clock", role: "timer", "aria-label": label });
  const status = h("span", { class: "ui:sr-only", role: "status" });
  const root = h("span", { class: "vui-countdown" }, clock, status);
  let timer = null;
  let done = false;
  const pad = (n) => String(n).padStart(2, "0");
  const left = () => Math.max(0, Math.ceil((end - Date.now()) / 1000));
  function paint() {
    const s = left();
    const days = Math.floor(s / 86_400);
    clock.textContent = `${days ? `${days}d ` : ""}${pad(Math.floor((s % 86_400) / 3600))}:${pad(Math.floor((s % 3600) / 60))}:${pad(s % 60)}`;
    if (s === 0 && !done) {
      done = true;
      clearInterval(timer);
      status.textContent = `${label}: finished`;
      onDone?.();
    }
  }
  function start() { clearInterval(timer); done = false; status.textContent = ""; timer = setInterval(paint, 250); paint(); }
  disposer.add(() => clearInterval(timer));
  start();
  return defineComponent(root, "countdown", disposer, { getSecondsLeft: left, restart(secs = seconds) { end = Date.now() + secs * 1000; start(); } });
}
