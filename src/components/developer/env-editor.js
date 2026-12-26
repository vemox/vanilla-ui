/** Edit environment variables. Secret values stay masked until the reader asks, and are left out of exports unless asked. */
import { h, uid, withDefaults } from "../../core/element.js";
import { listen, warnUnless } from "../../core/events.js";
import { msg } from "../../core/i18n.js";
import { AppIcon } from "../../core/icons.js";
import { Disposer, defineComponent } from "../../core/lifecycle.js";
import { copyText, download, toolButton } from "./toolkit.js";

const KEY = /^[A-Za-z_][A-Za-z0-9_]*$/;
const SECRET = /(secret|token|passw|pwd|credential|private|api[_-]?key|_key$|^key$|_dsn$|database_url)/i;

/** Read `.env` text: comments, `export`, single quotes (literal) and double quotes (with \n, \" and \\). */
export function parseEnv(text) {
  const found = [];
  const source = String(text).replace(/\r\n?/g, "\n");
  const line = /^[ \t]*(?:export[ \t]+)?([A-Za-z_][A-Za-z0-9_.-]*)[ \t]*=[ \t]*(?:"((?:\\[\s\S]|[^"\\])*)"|'([^']*)'|([^\n]*))[^\n]*$/gm;
  for (const [, key, double, single, bare] of source.matchAll(line)) {
    let value = single ?? "";
    if (double !== undefined) value = double.replace(/\\([\s\S])/g, (_, c) => ({ n: "\n", r: "\r", t: "\t" })[c] ?? c);
    else if (bare !== undefined) value = bare.replace(/(^|\s)#.*$/, "").trim();
    found.push({ key, value });
  }
  return found;
}

/** @param {{key:string,value:string|null}[]} variables */
export function serializeEnv(variables) {
  return variables.map(({ key, value }) => {
    if (value == null) return `# ${key}=`;
    if (/^[A-Za-z0-9_./:@,+-]*$/.test(value)) return `${key}=${value}`;
    return `${key}="${value.replace(/\\/g, "\\\\").replace(/"/g, '\\"').replace(/\n/g, "\\n").replace(/\r/g, "\\r")}"`;
  }).join("\n");
}

/**
 * A `value` of `null` on a secret means "stored on the server and not sent to the browser": it stays `null` until the
 * reader types a replacement.
 * @param {{ label: string, variables?: {key:string,value:string|null,secret?:boolean}[], readOnly?: boolean,
 *   isSecret?: (key: string) => boolean, onChange?: (variables: {key:string,value:string|null,secret:boolean}[], valid: boolean) => void,
 *   onExport?: (text: string) => void, className?: string }} options
 */
export function EnvironmentVariableEditor(options) {
  const props = withDefaults({ variables: [], readOnly: false, isSecret: (key) => SECRET.test(key) }, options);
  warnUnless(props.label, "EnvironmentVariableEditor needs a `label`");
  const disposer = new Disposer();
  const shown = new Set();
  let nextId = 0;
  const make = ({ key = "", value = "", secret }) => ({ id: ++nextId, key, value, secret: secret ?? props.isSecret(key), chosen: secret !== undefined });
  let rows = props.variables.map(make);
  const listNode = h("ul", { class: "vui-env__list", "aria-label": props.label });
  const status = h("p", { class: "vui-env__status", role: "status" });
  const include = h("input", { type: "checkbox", class: "vui-checkbox vui-env__include" });

  function problems() {
    const seen = new Map();
    rows.forEach((row) => seen.set(row.key, (seen.get(row.key) ?? 0) + 1));
    return new Map(rows.map((row) => {
      if (!row.key) return [row.id, row.value ? msg("Name the variable") : ""];
      if (!KEY.test(row.key)) return [row.id, msg("Use letters, digits and underscores; do not start with a digit")];
      return [row.id, seen.get(row.key) > 1 ? msg("This name is used more than once") : ""];
    }));
  }
  const get = () => rows.filter((row) => row.key).map(({ key, value, secret }) => ({ key, value, secret }));
  const isValid = () => [...problems().values()].every((p) => !p);
  function validate() {
    const found = problems();
    for (const item of listNode.children) {
      const text = found.get(Number(item.dataset.id));
      const input = item.querySelector('[data-field="key"]');
      input.setAttribute("aria-invalid", String(Boolean(text)));
      item.querySelector(".vui-env__problem").textContent = text;
    }
  }
  const changed = () => {
    validate();
    props.onChange?.(get(), isValid());
  };

  function rowNode(row) {
    const problemId = uid("env-problem");
    const hidden = row.secret && !shown.has(row.id);
    const field = (name, label, attrs) => h("input", { class: "vui-control vui-env__input", "data-field": name, "aria-label": label, spellcheck: "false", autocomplete: "off", autocapitalize: "off", readonly: props.readOnly || null, ...attrs });
    const button = (act, label, icon, pressed) => h("button", { type: "button", class: "vui-dev__button", "data-act": act, "aria-label": `${label}: ${row.key || msg("new variable")}`, title: label, "aria-pressed": pressed }, AppIcon({ name: icon }));
    return h("li", { class: "vui-env__row", "data-id": String(row.id), "data-secret": row.secret ? "" : null },
      field("key", msg("Name"), { type: "text", value: row.key, placeholder: "NAME", "aria-describedby": problemId }),
      field("value", msg("Value of {name}", { name: row.key || msg("new variable") }), { type: hidden ? "password" : "text", value: row.value ?? "", placeholder: row.value == null ? msg("Stored, type to replace") : msg("value"), autocomplete: hidden ? "new-password" : "off" }),
      h("span", { class: "vui-env__actions" },
        row.secret && row.value != null ? button("reveal", shown.has(row.id) ? msg("Hide value") : msg("Show value"), shown.has(row.id) ? "eye-off" : "eye", String(shown.has(row.id))) : null,
        props.readOnly ? null : button("secret", msg("Treat as secret"), row.secret ? "lock" : "unlock", String(row.secret)),
        row.value != null ? button("copy", msg("Copy value"), "copy") : null,
        props.readOnly ? null : button("remove", msg("Remove"), "trash")),
      h("p", { id: problemId, class: "vui-env__problem" }));
  }
  function render() {
    listNode.replaceChildren(...rows.map(rowNode));
    validate();
  }
  /** Update a row in place: rebuilding it would throw away focus and keystrokes that are on their way. */
  function restyle(row) {
    const node = [...listNode.children].find((li) => Number(li.dataset.id) === row.id);
    const fresh = rowNode(row);
    node.toggleAttribute("data-secret", row.secret);
    const input = node.querySelector('[data-field="value"]');
    const wanted = fresh.querySelector('[data-field="value"]');
    for (const name of ["type", "autocomplete", "aria-label"]) input.setAttribute(name, wanted.getAttribute(name));
    const actions = node.querySelector(".vui-env__actions");
    const focused = actions.contains(document.activeElement) ? document.activeElement.getAttribute("data-act") : null;
    actions.replaceChildren(...fresh.querySelector(".vui-env__actions").childNodes);
    if (focused) actions.querySelector(`[data-act="${focused}"]`)?.focus();
  }

  function add(variable = {}) {
    const row = make(variable);
    rows.push(row);
    listNode.append(rowNode(row));
    validate();
    listNode.lastElementChild.querySelector("input").focus();
  }
  /** Add or overwrite by name. Returns how many were read. */
  function importText(text) {
    if (props.readOnly) return 0;
    const found = parseEnv(text);
    for (const { key, value } of found) {
      const existing = rows.find((row) => row.key === key);
      if (existing) existing.value = value;
      else rows.push(make({ key, value }));
    }
    rows = rows.filter((row) => row.key || row.value);
    render();
    status.textContent = msg("{count} variables imported", { count: found.length });
    if (found.length) changed();
    return found.length;
  }
  const exportText = ({ includeSecrets = include.checked } = {}) => serializeEnv(get().map((v) => (v.secret && !includeSecrets ? { key: v.key, value: null } : v)));

  const paste = h("textarea", { class: "vui-control vui-env__paste", rows: "4", "aria-label": msg("Text in .env format"), placeholder: "KEY=value", spellcheck: "false" });
  const importBox = h("details", { class: "vui-env__import" }, h("summary", {}, msg("Import .env text")), paste,
    toolButton(disposer, { action: "import", label: msg("Import"), icon: "upload", text: msg("Import"), run: () => { if (importText(paste.value)) paste.value = ""; } }));
  const root = h("div", { class: ["vui-env", props.className] }, listNode,
    h("div", { class: "vui-env__bar" },
      props.readOnly ? null : toolButton(disposer, { action: "add", label: msg("Add variable"), icon: "plus", text: msg("Add variable"), run: () => add() }),
      h("span", { class: "vui-env__spacer" }),
      h("label", { class: "vui-env__option" }, include, msg("Include secret values")),
      toolButton(disposer, { action: "export", label: msg("Export .env"), icon: "download", text: msg("Export .env"), run: () => {
        const text = exportText();
        if (props.onExport) props.onExport(text);
        else download(".env", text, "text/plain");
      } })),
    props.readOnly ? null : importBox, status);

  listen(disposer, listNode, "input", (event) => {
    const input = /** @type {HTMLInputElement} */ (event.target);
    const row = rows.find((r) => r.id === Number(input.closest("li").dataset.id));
    row[input.dataset.field] = input.value;
    changed();
  });
  // once a name is complete, decide whether it looks secret (unless the reader already chose)
  listen(disposer, listNode, "change", (event) => {
    const input = /** @type {HTMLInputElement} */ (event.target);
    if (input.dataset.field !== "key") return;
    const row = rows.find((r) => r.id === Number(input.closest("li").dataset.id));
    row.secret = row.chosen ? row.secret : props.isSecret(row.key);
    restyle(row);
  });
  listen(disposer, listNode, "paste", (event) => {
    const input = /** @type {HTMLInputElement} */ (event.target);
    const text = event.clipboardData?.getData("text/plain") ?? "";
    // pasting several lines into a name field imports them all
    if (input.dataset.field !== "key" || !text.includes("\n") || !parseEnv(text).length) return;
    event.preventDefault();
    importText(text);
  });
  listen(disposer, listNode, "click", async (event) => {
    const button = /** @type {Element} */ (event.target).closest("[data-act]");
    if (!button) return;
    const row = rows.find((r) => r.id === Number(button.closest("li").dataset.id));
    const act = button.getAttribute("data-act");
    if (act === "reveal") {
      if (shown.has(row.id)) shown.delete(row.id);
      else shown.add(row.id);
      restyle(row);
    } else if (act === "secret") {
      row.secret = !row.secret;
      row.chosen = true;
      shown.delete(row.id);
      restyle(row);
      changed();
    } else if (act === "copy") {
      status.textContent = (await copyText(row.value)) ? msg("Copied") : msg("Copying is not available");
    } else if (act === "remove") {
      const index = rows.indexOf(row);
      rows.splice(index, 1);
      render();
      (listNode.children[Math.min(index, rows.length - 1)]?.querySelector("input") ?? root.querySelector('[data-action="add"]'))?.focus();
      changed();
    }
  });
  render();

  return defineComponent(root, "env-editor", disposer, {
    getVariables: get,
    setVariables(next) {
      shown.clear();
      rows = next.map(make);
      render();
    },
    isValid,
    importText,
    exportText,
  });
}
