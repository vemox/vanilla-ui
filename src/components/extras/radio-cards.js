import { h } from "../../core/element.js";
import { radios } from "./inputs-shared.js";

/**
 * Single choice shown as cards with a title and description (native radios).
 * @param {{ label: string, options: {value: string, label: string, description?: string, disabled?: boolean}[], value?: string, defaultValue?: string, name?: string, required?: boolean, onChange?: Function }} props
 */
export function RadioCards(props = {}) {
  return radios({ props, prefix: "cards", name: "radio-cards", className: "vui-cards", content: (o, input) =>
    h("label", { class: "vui-card-radio" }, input, h("span", { class: "vui-card-radio__text" }, h("span", { class: "vui-card-radio__title" }, o.label), o.description ? h("span", { class: "vui-card-radio__desc" }, o.description) : null)) });
}
