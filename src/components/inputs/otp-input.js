import { h, uid, withDefaults } from "../../core/element.js";
import { assertProp, listen } from "../../core/events.js";
import { msg } from "../../core/i18n.js";
import { Disposer } from "../../core/lifecycle.js";
import { createMessages } from "./field.js";
import { formControl } from "./form-control.js";

/**
 * One-time code as separate boxes. Typing advances, Backspace goes back, arrows move, pasting or SMS autofill fills all boxes.
 * - [options] length (default 6), label, name, value, defaultValue, required, onChange, onComplete
 * @param {import("../../types.js").FieldOptions & { length?: number, value?: string, defaultValue?: string, incompleteMessage?: string, onChange?: (value: string, event: Event) => void, onComplete?: (value: string) => void }} [options]
 */
export function OTPInput(options = {}) {
  const props = withDefaults({ length: 6, label: msg("Verification code") }, options);
  assertProp(Number.isInteger(props.length) && props.length > 0, "OTPInput length must be a positive integer");
  const disposer = new Disposer();
  const id = props.id ?? uid("otp");
  const messages = createMessages(id, { description: props.description });
  const boxes = Array.from({ length: props.length }, (_, i) => {
    const box = h("input", { type: "text", inputmode: "numeric", pattern: "\\d*", class: "vui-otp__box", "aria-label": msg("Digit {n} of {total}", { n: i + 1, total: props.length }), autocomplete: i === 0 ? "one-time-code" : "off" });
    box.disabled = Boolean(props.disabled);
    return box;
  });
  const hidden = h("input", { type: "hidden", name: props.name });
  const root = h("fieldset", { id, class: "vui-otp", "data-size": props.size ?? "md" }, h("legend", { class: "vui-otp__label" }, props.label), h("div", { class: "vui-otp__row" }, ...boxes), hidden, messages.descEl, messages.errEl);
  messages.bind(root, { invalid: false });
  const digits = (v) => String(v ?? "").replace(/\D/g, "").slice(0, props.length);
  const read = () => boxes.map((b) => b.value).join("");

  const form = formControl({
    props, name: "otp-input", root, control: boxes[0], disposer, messages, fallback: "", coerce: digits,
    render: (value) => { boxes.forEach((b, i) => { b.value = value[i] ?? ""; }); hidden.value = value; },
    check: (value) => (value && value.length < props.length ? (props.incompleteMessage ?? msg("Enter every digit.")) : null),
  });
  function commit(value, event) {
    form.commit(value, event);
    if (value.length === props.length) props.onComplete?.(value);
  }
  function fill(start, text, event) {
    const current = read();
    const next = digits(current.slice(0, start) + text + current.slice(start + text.length));
    commit(next, event);
    boxes[Math.min(start + text.length, next.length, props.length - 1)].focus();
  }
  boxes.forEach((box, i) => {
    listen(disposer, box, "focus", () => {
      const first = boxes.findIndex((b) => !b.value);
      if (first >= 0 && i > first) boxes[first].focus(); else box.select();
    });
    listen(disposer, box, "input", (event) => {
      const text = box.value.replace(/\D/g, "");
      if (!text) { commit(digits(read()), event); return; }
      box.value = text.slice(-1);
      fill(i, text.length > 2 ? text : text.slice(-1), event);
    });
    listen(disposer, box, "paste", (event) => {
      event.preventDefault();
      const text = digits(event.clipboardData?.getData("text"));
      if (text) fill(text.length === props.length ? 0 : i, text, event);
    });
    listen(disposer, box, "keydown", (event) => {
      if (event.key === "Backspace") {
        event.preventDefault();
        const at = box.value ? i : Math.max(0, i - 1);
        const value = read();
        commit(value.slice(0, at) + value.slice(at + 1), event);
        boxes[at].focus();
      } else if (event.key === "ArrowLeft" && i > 0) { event.preventDefault(); boxes[i - 1].focus(); }
      else if (event.key === "ArrowRight" && i < props.length - 1) { event.preventDefault(); boxes[i + 1].focus(); }
    });
  });
  return form.element;
}
