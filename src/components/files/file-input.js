import { msg } from "../../core/i18n.js";
import { h, setAttr, uid, withDefaults, assignOptions } from "../../core/element.js";
import { listen, warnUnless } from "../../core/events.js";
import { Disposer, defineComponent } from "../../core/lifecycle.js";
import { createField } from "../inputs/field.js";
import { validateFiles } from "./upload-model.js";

/**
 * File input for plain HTML forms: a NATIVE `<input type="file" name>` (so it submits with the form) with a label, description, error and the same
 * validation rules as the uploader (type, size, count). After validation the input's own `files` is rewritten with the accepted files only, so a rejected pick is
 * never submitted. Nothing is uploaded: this only selects.
 *
 * @param {Object} [options]
 * @param {string} [options.label] @param {string} [options.name] @param {string|string[]} [options.accept] @param {boolean} [options.multiple]
 * @param {number} [options.maxSize] @param {number} [options.minSize] @param {number} [options.maxFiles] @param {object} [options.messages]
 * @param {boolean} [options.required] @param {boolean} [options.disabled] @param {string} [options.description] @param {string} [options.error]
 * @param {(files: File[]) => void} [options.onChange]
 * @returns with control, getFiles(), validate(), isValid(), setError(), clearError(), reset(), update(patch), destroy()
 */
export function FileInput(options = {}) {
  const props = withDefaults({ multiple: false }, options);
  warnUnless(props.label || props.ariaLabel, "FileInput without `label` or `ariaLabel` has no accessible name");
  const disposer = new Disposer();
  const id = props.id ?? uid("fileinput");
  const field = createField({ id, label: props.label, required: props.required, description: props.description, error: props.error, className: props.className });
  const control = h("input", { type: "file", id, class: "vui-fileinput" });
  field.root.append(field.labelEl, control, field.descEl, field.errEl);
  field.bind(control);
  let externalError = "";
  let rejectedMessage = "";

  const files = () => [...(control.files ?? [])];
  function currentError() {
    if (externalError) return externalError;
    if (rejectedMessage) return rejectedMessage;
    return props.required && files().length === 0 ? (props.requiredMessage ?? msg("Choose a file.")) : null;
  }
  const showError = (message) => field.setError(message ?? "");

  listen(disposer, control, "change", () => {
    externalError = "";
    const picked = files();
    const { accepted, rejected } = validateFiles(picked, [], { accept: props.accept, maxSize: props.maxSize, minSize: props.minSize, maxFiles: props.multiple ? props.maxFiles : 1, multiple: props.multiple, messages: props.messages });
    rejectedMessage = rejected.map((r) => r.message).join(" ");
    if (rejected.length && typeof DataTransfer !== "undefined") {
      const transfer = new DataTransfer();
      for (const f of accepted) transfer.items.add(f);
      control.files = transfer.files; // the rejected files are no longer part of the form
    }
    showError(currentError());
    props.onChange?.(accepted);
  });

  function sync() {
    field.setLabel(props.label, props.required);
    field.setDescription(props.description);
    setAttr(control, "name", props.name);
    setAttr(control, "aria-label", props.ariaLabel);
    const accept = Array.isArray(props.accept) ? props.accept.join(",") : props.accept;
    setAttr(control, "accept", accept);
    control.multiple = Boolean(props.multiple);
    control.required = Boolean(props.required);
    control.disabled = Boolean(props.disabled);
  }
  sync();
  showError(props.error ?? "");

  return defineComponent(field.root, "file-input", disposer, {
    control,
    /** @returns {File[]} the files currently selected (already validated) */
    getFiles: files,
    validate() {
      const message = currentError();
      showError(message);
      return !message;
    },
    isValid: () => !currentError(),
    setError(message) {
      externalError = message ?? "";
      showError(currentError());
    },
    clearError() {
      externalError = "";
      rejectedMessage = "";
      showError("");
    },
    reset() {
      control.value = "";
      externalError = "";
      rejectedMessage = "";
      showError("");
    },
    focus: (opts) => control.focus(opts),
    update(patch = {}) {
      assignOptions(props, patch);
      sync();
      if ("error" in patch) showError(patch.error ?? "");
    },
  });
}
