/** Language registry. Grammars are loaded on first use, so an application only downloads the ones it shows. */
import { initialState, stateKey, tokenizeLine } from "./tokenizer.js";

/** @typedef {"full"|"partial"|"plain"} LanguageSupport */

const languages = new Map();
const aliases = new Map();
const grammars = new Map();
const loading = new Map();

/**
 * Add or replace a language.
 * @param {string} id
 * @param {{ label?: string, aliases?: string[], extensions?: string[], support?: LanguageSupport, note?: string,
 *   grammar?: object, load?: () => Promise<Record<string, object>|object>, lineComment?: string, blockComment?: [string, string],
 *   indent?: number, insertSpaces?: boolean, fold?: "brackets"|"indent"|"markdown", keywords?: string }} definition
 *   `grammar` is used directly; `load` resolves to a grammar (or an object of grammars keyed by language id).
 */
export function registerLanguage(id, definition) {
  if (!id) throw new Error("vanilla-ui: registerLanguage needs an id");
  const language = { id, label: id, aliases: [], extensions: [], support: definition.grammar || definition.load ? "partial" : "plain", indent: 2, insertSpaces: true, fold: "brackets", ...definition };
  languages.set(id, language);
  for (const alias of [id, ...language.aliases]) aliases.set(alias.toLowerCase(), id);
  grammars.delete(id);
  loading.delete(id);
  if (language.grammar) grammars.set(id, language.grammar);
}

/**
 * Look a language up by id or alias. Unknown names resolve to plain text.
 * @param {string} [name]
 */
export function getLanguage(name) {
  return languages.get(aliases.get(String(name ?? "").toLowerCase()) ?? "text");
}

/** Every registered language, in registration order. */
export function listLanguages() {
  return [...languages.values()];
}

/**
 * Load the grammar of a language (a no-op for plain text). Rejects if the loader fails, and can be retried.
 * @param {string} name
 */
export async function loadLanguage(name) {
  const language = getLanguage(name);
  if (grammars.has(language.id) || !language.load) return language;
  let pending = loading.get(language.id);
  if (!pending) {
    pending = Promise.resolve(language.load()).then((result) => {
      if (result.states) grammars.set(language.id, result);
      else {
        // a bundle of grammars: keep them all, the embedded languages among them are needed too
        for (const [key, grammar] of Object.entries(result)) grammars.set(key, grammar);
      }
    }).catch((error) => { loading.delete(language.id); throw error; });
    loading.set(language.id, pending);
  }
  await pending;
  return language;
}

/** True once highlighting for `name` can run synchronously. */
export const isLanguageLoaded = (name) => grammars.has(getLanguage(name).id);

export const grammarFor = (id) => grammars.get(id);

/** Keywords, types, constants and built-ins of a loaded language, for completion. */
export function languageWords(name) {
  const grammar = grammars.get(getLanguage(name).id);
  if (!grammar) return [];
  const found = new Set(getLanguage(name).keywords?.split(" ") ?? []);
  for (const rules of Object.values(grammar.states)) {
    if (!Array.isArray(rules)) continue;
    for (const [, type] of rules) for (const word of /** @type {any} */ (type)?.words ?? []) found.add(word);
  }
  return [...found];
}

/**
 * Tokenize lines with an already loaded language.
 * @param {string[]} lines @param {string} name
 */
export function createTokenCache(name) {
  const id = getLanguage(name).id;
  let cache = [];
  return {
    /**
     * Tokens of every line up to `upTo`. Unchanged lines that start in the same state are reused.
     * @param {string[]} lines @param {number} [upTo]
     */
    update(lines, upTo = lines.length) {
      let state = initialState(id);
      const next = [];
      // lines that moved (an insertion or deletion above) are found again by their text and state
      let shift = 0;
      for (let i = 0; i < upTo; i += 1) {
        const line = lines[i];
        const key = stateKey(state);
        let entry = cache[i - shift];
        if (!entry || entry.line !== line || entry.key !== key) {
          entry = null;
          for (let j = Math.max(0, i - shift - 3); j <= i - shift + 3; j += 1) {
            if (cache[j] && cache[j].line === line && cache[j].key === key) { entry = cache[j]; shift = i - j; break; }
          }
        }
        if (!entry) {
          const result = tokenizeLine(line, state, grammarFor);
          entry = { line, key, tokens: result.tokens, state: result.state };
        }
        next.push(entry);
        state = entry.state;
      }
      cache = next.concat(cache.slice(next.length - shift));
      return next;
    },
    clear() { cache = []; },
  };
}

/**
 * Tokens of a whole text, one array of [start, type] per line. Loads the language first.
 * @param {string} code @param {string} name
 * @returns {Promise<[number, string|null][][]>}
 */
export async function tokenize(code, name) {
  await loadLanguage(name);
  return createTokenCache(name).update(String(code).split("\n")).map((entry) => entry.tokens);
}

/* ---- built-in languages ---- */
const clike = () => import("./grammars/clike.js").then((m) => m.default);
const web = () => import("./grammars/web.js").then((m) => m.default);
const data = () => import("./grammars/data.js").then((m) => m.default);
const script = () => import("./grammars/script.js").then((m) => m.default);

const C = { lineComment: "//", blockComment: /** @type {[string, string]} */ (["/*", "*/"]) };
const HTMLC = { blockComment: /** @type {[string, string]} */ (["<!--", "-->"]), fold: /** @type {const} */ ("indent") };
const HASH = { lineComment: "#" };

registerLanguage("text", { label: "Plain text", aliases: ["plain", "plaintext", "txt"], extensions: ["txt"], support: "plain", fold: "indent" });
for (const [id, label, alias, extensions, support, load, extra, note] of [
  ["rust", "Rust", ["rs"], ["rs"], "full", clike, { ...C, indent: 4 }],
  ["go", "Go", ["golang"], ["go"], "full", clike, { ...C, indent: 4, insertSpaces: false }],
  ["javascript", "JavaScript", ["js", "mjs", "cjs", "node"], ["js", "mjs", "cjs"], "full", clike, C],
  ["typescript", "TypeScript", ["ts", "mts", "cts"], ["ts", "mts", "cts"], "full", clike, C],
  ["jsx", "JSX", [], ["jsx"], "full", clike, C],
  ["tsx", "TSX", [], ["tsx"], "full", clike, C],
  ["json", "JSON", ["jsonc", "json5"], ["json", "jsonc"], "full", data, C],
  ["css", "CSS", [], ["css"], "full", web, { blockComment: C.blockComment }],
  ["scss", "SCSS", ["sass"], ["scss"], "partial", web, C, "The indented .sass syntax is not recognised separately."],
  ["html", "HTML", ["htm"], ["html", "htm"], "full", web, HTMLC],
  ["xml", "XML", [], ["xml"], "full", web, HTMLC],
  ["svg", "SVG", [], ["svg"], "full", web, HTMLC],
  ["handlebars", "Handlebars", ["mustache"], ["handlebars", "mustache"], "full", web, { ...HTMLC, blockComment: ["{{!--", "--}}"] }],
  ["hbs", "HBS", [], ["hbs"], "full", web, { ...HTMLC, blockComment: ["{{!--", "--}}"] }],
  ["markdown", "Markdown", ["md"], ["md", "markdown"], "partial", web, { ...HTMLC, fold: "markdown" }, "Common Markdown and fenced code; reference links and nested emphasis are approximated."],
  ["yaml", "YAML", ["yml"], ["yaml", "yml"], "partial", data, { ...HASH, fold: "indent" }, "Common YAML; anchors and tags are marked, complex keys are not."],
  ["toml", "TOML", [], ["toml"], "full", data, HASH],
  ["sql", "SQL", ["postgres", "postgresql", "mysql", "sqlite"], ["sql"], "partial", data, { lineComment: "--", blockComment: C.blockComment }, "A shared keyword set; dialect-specific words may stay plain."],
  ["bash", "Bash", ["sh", "zsh"], ["sh", "bash", "zsh"], "partial", script, HASH, "Quoting, variables, here-documents and common commands; complex nesting is approximated."],
  ["shell", "Shell", ["console", "shell-session"], [], "partial", script, HASH, "Terminal sessions: prompt lines are highlighted as commands, other lines as output."],
  ["python", "Python", ["py"], ["py", "pyi"], "full", script, { ...HASH, indent: 4, fold: "indent" }],
  ["java", "Java", [], ["java"], "full", clike, { ...C, indent: 4 }],
  ["c", "C", ["h"], ["c", "h"], "full", clike, { ...C, indent: 4 }],
  ["cpp", "C++", ["c++", "cc", "hpp", "cxx"], ["cpp", "cc", "cxx", "hpp"], "full", clike, { ...C, indent: 4 }],
  ["csharp", "C#", ["c#", "cs", "dotnet"], ["cs"], "full", clike, { ...C, indent: 4 }],
  ["php", "PHP", [], ["php"], "partial", web, { ...C, indent: 4 }, "PHP inside HTML; interpolation inside strings is limited."],
  ["ruby", "Ruby", ["rb"], ["rb"], "partial", script, { ...HASH, fold: "indent" }, "Common Ruby; percent literals and here-documents cover the usual forms only."],
  ["zig", "Zig", [], ["zig"], "full", clike, { ...C, indent: 4 }],
]) registerLanguage(id, { label, aliases: alias, extensions, support, load, note, ...extra });
