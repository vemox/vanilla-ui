import { h } from "../../core/element.js";
import { radios } from "./inputs-shared.js";

/**
 * Colour choice from fixed swatches (native radios). The value is the chosen option's `value`.
 * @param {{ label: string, options: {value: string, label: string, disabled?: boolean}[], value?: string, defaultValue?: string, name?: string, required?: boolean, onChange?: Function }} props each `value` is a CSS colour
 */
export function ColorSwatchPicker(props = {}) {
  return radios({ props, prefix: "swatch", name: "color-swatch-picker", className: "vui-swatches", content: (o, input) =>
    h("label", { class: "vui-swatch", title: o.label }, input, h("span", { class: "vui-swatch__color", style: { background: o.value }, "aria-hidden": "true" }), h("span", { class: "ui:sr-only" }, o.label)) });
}
