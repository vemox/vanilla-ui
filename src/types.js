/** Shared option shapes for the generated TypeScript declarations. Types only: there is no code here. */

/**
 * @typedef {"sm"|"md"|"lg"} Size
 * @typedef {"primary"|"secondary"|"outline"|"ghost"|"subtle"|"destructive"} ButtonVariant
 * @typedef {{ value: string, label: string, disabled?: boolean }} Option
 *
 * @typedef {Object} FieldOptions options every form field takes
 * @property {string} [id] @property {string} [label] @property {string} [ariaLabel] @property {boolean} [hideLabel] @property {string} [description]
 * @property {string} [error] @property {string} [name] @property {boolean} [required] @property {string} [requiredMessage] @property {boolean} [disabled]
 * @property {string} [className] @property {Size} [size] @property {"blur"|"submit"} [validateOn]
 * @property {(event: Event) => void} [onBlur] @property {(event: Event) => void} [onFocus]
 *
 * @typedef {FieldOptions & { value?: string, defaultValue?: string, type?: string, placeholder?: string, autocomplete?: string, inputMode?: string,
 *   prefix?: string, suffix?: string, min?: string|number, max?: string|number, step?: string|number, minLength?: number, maxLength?: number,
 *   pattern?: string|RegExp, patternMessage?: string, readOnly?: boolean, clearable?: boolean, showCounter?: boolean, rows?: number, autoResize?: boolean,
 *   rules?: ((value: unknown) => string|null)[], onInput?: (value: string, event: Event) => void, onChange?: (value: string, event: Event) => void }} InputOptions
 */
export {};
