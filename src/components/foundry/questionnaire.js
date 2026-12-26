import { h, uid, withDefaults } from "../../core/element.js";
import { listen, warnUnless } from "../../core/events.js";
import { createValueState } from "../../core/form.js";
import { msg } from "../../core/i18n.js";
import { Disposer, defineComponent } from "../../core/lifecycle.js";
import { Button } from "../actions/button.js";
import { ProgressBar } from "../feedback/progress.js";
import { Input, Textarea } from "../inputs/text-field.js";
import { RadioGroup } from "../selection/radio-group.js";
import { CheckboxGroup } from "../selection/segmented.js";

/**
 * @typedef {{ name: string, label: string, type?: "single"|"multiple"|"text", options?: { value: string, label: string, description?: string }[],
 *   required?: boolean, description?: string, placeholder?: string, multiline?: boolean }} Question
 */

const answered = (value) => !(value == null || value === "" || (Array.isArray(value) && value.length === 0));

/**
 * Questions one at a time: pick one (`single`), pick several (`multiple`) or write (`text`). Each question is required or can be
 * skipped. Back, Skip and Next move through them, a line says where you are ("Question 2 of 5"), and Finish shows the answers.
 * The value is an object keyed by question name; skipped questions are left out. For free-form steps with your own content, use Wizard.
 * @param {{ questions: Question[], value?: Record<string, any>, defaultValue?: Record<string, any>, label?: string, finishLabel?: string,
 *   doneText?: string, className?: string, onChange?: (value: Record<string, any>) => void, onComplete?: (value: Record<string, any>) => void }} options
 */
export function Questionnaire(options) {
  const props = withDefaults({ label: msg("Questions"), finishLabel: msg("Finish"), doneText: msg("Thanks. These are your answers.") }, options);
  const questions = props.questions ?? [];
  warnUnless(questions.length > 0, "Questionnaire needs `questions`");
  const disposer = new Disposer();
  const id = uid("questions");
  const state = createValueState({ value: props.value, defaultValue: props.defaultValue, fallback: {} });
  let index = 0;
  let done = false;
  let field = null;
  let summaryButtons = [];
  const clearSummary = () => { for (const b of summaryButtons) b.destroy(); summaryButtons = []; };

  const status = h("p", { id: `${id}-status`, class: "vui-questions__status", "aria-live": "polite" });
  const bar = ProgressBar({ label: msg("Progress"), value: 0, size: "sm", className: "vui-questions__bar" });
  const stage = h("div", { class: "vui-questions__stage" });
  const back = Button({ label: msg("Back"), variant: "ghost", iconStart: "arrow-left", onClick: () => go(index - 1) });
  const skip = Button({ label: msg("Skip"), variant: "outline", onClick: () => { setAnswer(questions[index].name, undefined); advance(); } });
  const next = Button({ label: msg("Next"), iconEnd: "arrow-right", onClick: () => { if (commit()) advance(); } });
  const nav = h("div", { class: "vui-questions__nav" }, back, h("span", { class: "vui-spacer" }), skip, next);
  const root = h("section", { class: ["vui-questions", props.className].filter(Boolean).join(" "), "aria-label": props.label }, h("div", { class: "vui-questions__head" }, status, bar), stage, nav);

  const answers = () => ({ ...state.get() });
  function setAnswer(name, value) {
    const next_ = answers();
    if (answered(value)) next_[name] = Array.isArray(value) ? [...value] : value;
    else delete next_[name];
    if (!state.controlled) state.set(next_);
    props.onChange?.(next_);
  }
  /** Save the current field into the value; false (with the field's own error shown) when a required question is empty. */
  function commit() {
    const question = questions[index];
    if (!field || !question) return true;
    if (question.required && typeof field.validate === "function" && !field.validate()) { field.focus?.(); return false; }
    setAnswer(question.name, field.getValue());
    return true;
  }
  function advance() {
    if (index < questions.length - 1) go(index + 1);
    else finish();
  }
  function build(question) {
    const current = answers()[question.name];
    const common = { label: question.label, description: question.description, required: Boolean(question.required), name: `${id}-${question.name}` };
    if (question.type === "multiple") return CheckboxGroup({ ...common, options: question.options ?? [], defaultValue: Array.isArray(current) ? current : [], minSelected: question.required ? 1 : undefined });
    if (question.type === "text") {
      const make = question.multiline ? Textarea : Input;
      return make({ ...common, placeholder: question.placeholder, defaultValue: typeof current === "string" ? current : "" });
    }
    return RadioGroup({ ...common, options: question.options ?? [], defaultValue: typeof current === "string" ? current : null });
  }
  function go(to, focus = true) {
    if (to < 0 || to >= questions.length) return;
    if (field && !done && to > index && !commit()) return;
    if (field && !done && to < index) setAnswer(questions[index].name, field.getValue()); // keep what was typed, valid or not
    done = false;
    index = to;
    clearSummary();
    field?.destroy();
    const question = questions[index];
    field = build(question);
    stage.replaceChildren(field);
    paint();
    if (focus) queueMicrotask(() => (field.querySelector("input:checked, input, textarea, select") ?? field)?.focus?.());
  }
  function paint() {
    const total = questions.length;
    const question = questions[index];
    root.dataset.state = done ? "done" : "asking";
    status.textContent = done ? msg("All {total} questions done", { total }) : msg("Question {n} of {total}", { n: index + 1, total });
    bar.setValue(Math.round(((done ? total : index) / total) * 100));
    back.update({ disabled: !done && index === 0 });
    skip.hidden = done || Boolean(question?.required);
    next.hidden = done;
    next.update({ label: index === total - 1 ? props.finishLabel : msg("Next"), iconEnd: index === total - 1 ? "check" : "arrow-right" });
  }
  function finish() {
    done = true;
    field?.destroy();
    field = null;
    const value = answers();
    clearSummary();
    const keep = (button) => { summaryButtons.push(button); return button; };
    const text = (question) => {
      const v = value[question.name];
      if (!answered(v)) return msg("Skipped");
      const label = (x) => question.options?.find((o) => o.value === x)?.label ?? String(x);
      return Array.isArray(v) ? v.map(label).join(", ") : label(v);
    };
    const summary = h("dl", { class: "vui-questions__summary" }, ...questions.flatMap((question, i) => [
      h("dt", {}, question.label),
      h("dd", {}, h("span", { "data-skipped": answered(value[question.name]) ? null : "" }, text(question)),
        keep(Button({ label: msg("Change"), variant: "ghost", size: "sm", ariaLabel: msg("Change the answer to {question}", { question: question.label }), onClick: () => { done = false; index = i; field = null; go(i); } }))),
    ]));
    const heading = h("h3", { class: "vui-questions__done", tabindex: "-1" }, props.doneText);
    stage.replaceChildren(heading, summary);
    index = questions.length - 1;
    paint();
    heading.focus();
    props.onComplete?.(value);
  }
  listen(disposer, stage, "keydown", (event) => {
    if (event.key === "Enter" && event.target.matches?.("input[type=text], input:not([type])") && !event.isComposing) { event.preventDefault(); next.click(); }
  });
  go(0, false);
  disposer.add(() => { clearSummary(); field?.destroy(); bar.destroy(); back.destroy(); skip.destroy(); next.destroy(); });

  return defineComponent(root, "questionnaire", disposer, {
    getValue: () => answers(),
    /** Replace the answers (both modes; no onChange). */
    setValue(next_) { state.set({ ...(next_ ?? {}) }); if (!done) go(index, false); },
    /** 0-based index of the question on screen. */
    getIndex: () => index,
    isDone: () => done,
    /** Show question `i` (moving forward checks the current one). */
    goTo: (i) => go(i),
    /** Clear the answers and start again. */
    reset() { state.set({}); done = false; clearSummary(); field?.destroy(); field = null; index = 0; go(0); },
  });
}
