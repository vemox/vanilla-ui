import { append, h, uid, withDefaults } from "../../core/element.js";
import { assertProp, keepNativeMenuOff, listen } from "../../core/events.js";
import { msg } from "../../core/i18n.js";
import { Disposer } from "../../core/lifecycle.js";
import { onOutsidePress, pushLayer } from "../../core/overlay.js";
import { createFloating } from "../../core/position.js";
import { normalizeText } from "../data-display/data-table-model.js";
import { createField } from "../inputs/field.js";
import { formControl } from "../inputs/form-control.js";

/**
 * Text area that suggests people (or anything) after a trigger character. The value is the plain text.
 * @param {{ label: string, people: {value: string, label: string}[], trigger?: string, name?: string, value?: string, defaultValue?: string, rows?: number, onChange?: Function, onMention?: (person: {value: string, label: string}) => void }} options
 */
export function MentionInput(options = {}) {
  const props = withDefaults({ people: [], trigger: "@", rows: 3 }, options);
  assertProp(props.label, "MentionInput needs a `label`");
  const disposer = new Disposer();
  const id = props.id ?? uid("mention");
  const listId = `${id}-list`;
  const field = createField({ id, label: props.label, required: props.required, description: props.description, className: props.className });
  const area = h("textarea", { id, class: "vui-control vui-mention__area", rows: String(props.rows), name: props.name, "aria-autocomplete": "list" });
  const list = h("ul", { id: listId, role: "listbox", class: "vui-listbox vui-popup", "aria-label": msg("Suggestions") });
  keepNativeMenuOff(disposer, list);
  const status = h("p", { role: "status", class: "ui:sr-only" });
  append(field.root, field.labelEl, area, status, field.descEl, field.errEl);
  field.bind(area);
  const floating = createFloating({ anchor: area, floating: list, placement: "bottom-start", offset: 4, matchWidth: true, constrainHeight: true });
  let shown = [];
  let active = 0;
  let start = -1;
  let release = null;
  const form = formControl({ props, name: "mention-input", root: field.root, control: area, disposer, messages: field, fallback: "", coerce: (v) => String(v ?? ""),
    render: (value) => { if (area.value !== value) area.value = value; } });
  function close() {
    floating.hide();
    release?.();
    release = null;
    area.removeAttribute("data-open");
    area.removeAttribute("aria-controls");
    area.removeAttribute("aria-activedescendant");
    shown = [];
    status.textContent = "";
  }
  function highlight(i) {
    active = i;
    [...list.children].forEach((li, n) => { li.setAttribute("data-active", String(n === i)); li.setAttribute("aria-selected", String(n === i)); });
    area.setAttribute("aria-activedescendant", `${listId}-${i}`);
  }
  function suggest() {
    const before = area.value.slice(0, area.selectionStart);
    start = before.lastIndexOf(props.trigger);
    const query = before.slice(start + props.trigger.length);
    if (start < 0 || (start > 0 && !/\s/.test(before[start - 1])) || /\s/.test(query)) return close();
    shown = props.people.filter((p) => normalizeText(p.label).includes(normalizeText(query))).slice(0, 8);
    if (!shown.length) return close();
    list.replaceChildren(...shown.map((p, i) => h("li", { id: `${listId}-${i}`, role: "option", class: "vui-option", "data-index": String(i) }, p.label)));
    floating.show();
    release ??= pushLayer({ onEscape: (event) => { event.preventDefault(); close(); } });
    area.setAttribute("data-open", "");
    area.setAttribute("aria-controls", listId);
    status.textContent = msg("{n} suggestions.", { n: shown.length });
    highlight(0);
  }
  function pick(person, event) {
    const caret = area.selectionStart;
    const insert = `${props.trigger}${person.label} `;
    const next = area.value.slice(0, start) + insert + area.value.slice(caret);
    close();
    area.value = next;
    area.setSelectionRange(start + insert.length, start + insert.length);
    form.commit(next, event);
    props.onMention?.(person);
  }
  listen(disposer, area, "input", (event) => { form.commit(area.value, event); suggest(); });
  listen(disposer, area, "keydown", (event) => {
    if (!shown.length) return;
    if (event.key === "ArrowDown") highlight((active + 1) % shown.length);
    else if (event.key === "ArrowUp") highlight((active - 1 + shown.length) % shown.length);
    else if (event.key === "Enter" || event.key === "Tab") pick(shown[active], event);
    else return;
    event.preventDefault();
  });
  listen(disposer, list, "pointerdown", (event) => event.preventDefault());
  listen(disposer, list, "click", (event) => { const li = event.target.closest("[data-index]"); if (li) pick(shown[Number(li.dataset.index)], event); });
  listen(disposer, area, "blur", close);
  onOutsidePress(() => [area, list], close, disposer);
  disposer.add(() => { close(); floating.destroy(); });
  return form.element;
}
