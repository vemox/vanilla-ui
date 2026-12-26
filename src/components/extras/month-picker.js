import { h, withDefaults } from "../../core/element.js";
import { assertProp, listen } from "../../core/events.js";
import { msg } from "../../core/i18n.js";
import { Disposer } from "../../core/lifecycle.js";
import { formControl } from "../inputs/form-control.js";
import { group } from "./pickers-shared.js";

/**
 * Month and year chosen with two native selects (works where `<input type="month">` does not). The value is "YYYY-MM" or "".
 * @param {{ label: string, name?: string, locale?: string, fromYear?: number, toYear?: number, value?: string, defaultValue?: string, required?: boolean, onChange?: Function }} options
 */
export function MonthPicker(options = {}) {
  const now = new Date().getFullYear();
  const props = withDefaults({ fromYear: now - 10, toYear: now + 10 }, options);
  assertProp(props.label, "MonthPicker needs a `label`");
  assertProp(props.fromYear <= props.toYear, "MonthPicker `fromYear` must not exceed `toYear`");
  const disposer = new Disposer();
  const names = new Intl.DateTimeFormat(props.locale, { month: "long", timeZone: "UTC" });
  const option = (value, label) => h("option", { value }, label);
  const month = h("select", { class: "vui-control vui-control--text", "aria-label": msg("{label}: month", { label: props.label }) }, option("", msg("Month")),
    ...Array.from({ length: 12 }, (_, i) => option(String(i + 1).padStart(2, "0"), names.format(new Date(Date.UTC(2000, i, 1))))));
  const year = h("select", { class: "vui-control vui-control--text", "aria-label": msg("{label}: year", { label: props.label }) }, option("", msg("Year")),
    ...Array.from({ length: props.toYear - props.fromYear + 1 }, (_, i) => option(String(props.fromYear + i), String(props.fromYear + i))));
  const hidden = h("input", { type: "hidden", name: props.name });
  const { root, messages } = group(props, "month", "vui-monthpicker", h("div", { class: "vui-row" }, month, year), hidden);
  const coerce = (v) => (/^\d{4}-(0[1-9]|1[0-2])$/.test(v ?? "") ? v : "");
  let partial = false;
  const form = formControl({ props, name: "month-picker", root, control: month, disposer, messages, fallback: "", coerce,
    render: (value) => {
      hidden.value = value;
      if (!value && partial) return;
      month.value = value.slice(5);
      year.value = value.slice(0, 4);
    },
    check: (v) => (!v && partial ? msg("Choose both month and year.") : null) });
  listen(disposer, root, "change", (event) => {
    const value = month.value && year.value ? `${year.value}-${month.value}` : "";
    partial = !value && Boolean(month.value || year.value);
    form.commit(value, event);
  });
  return form.element;
}
