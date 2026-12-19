/**
 * A small stateful tokenizer. A grammar is a set of named states; each state is a list of rules tried at the
 * current position (sticky regular expressions). The state stack is carried from line to line, so comments,
 * strings and embedded languages that span lines are recognised, and only changed lines need to be read again.
 *
 * Grammar: { states: { root: Rule[], name: Rule[] | ((data) => Rule[]) }, inject?: Rule[] }
 * Rule: [regex, type, action?]
 *   type   a token name, null (plain), an array (one per capture group) or a function (match) => name|null
 *   action { push: state, data?, set: state, pop: true|number, embed: grammarName|((match, data) => grammarName), end: regex }
 *          `data` and `end` may be functions of the match.
 */

/** Longer lines are shown as plain text: highlighting them would freeze the page. */
export const MAX_LINE = 5000;

const sticky = new WeakMap();
function toSticky(regex) {
  let result = sticky.get(regex);
  if (!result) sticky.set(regex, (result = new RegExp(regex.source, `${regex.flags.replace(/[gy]/g, "")}y`)));
  return result;
}

const rulesCache = new WeakMap();
function rulesFor(grammar, frame) {
  const state = grammar.states[frame.state];
  if (typeof state !== "function") return grammar.inject ? cached(grammar, frame.state, () => [...grammar.inject, ...state]) : state;
  return cached(grammar, `${frame.state}\u0000${frame.data ?? ""}`, () => [...(grammar.inject ?? []), ...state(frame.data)]);
}
function cached(grammar, key, build) {
  let map = rulesCache.get(grammar);
  if (!map) rulesCache.set(grammar, (map = new Map()));
  let rules = map.get(key);
  if (!rules) map.set(key, (rules = build()));
  return rules;
}

/** The state a document starts in. */
export const initialState = (name) => [{ grammar: name, state: "root", data: null, end: null }];

/** Two equal keys mean the following lines tokenize identically. */
export function stateKey(stack) {
  let key = keys.get(stack);
  if (key === undefined) keys.set(stack, (key = stack.map((f) => `${f.grammar}.${f.state}.${f.data ?? ""}.${f.end?.source ?? ""}`).join("|")));
  return key;
}
const keys = new WeakMap();

/**
 * Tokenize one line.
 * @param {string} line
 * @param {object[]} stack state at the start of the line (not modified)
 * @param {(name: string) => object|undefined} grammarFor
 * @returns {{ tokens: [number, string|null][], state: object[] }} tokens are [start offset, type], covering the whole line
 */
export function tokenizeLine(line, stack, grammarFor) {
  const tokens = [];
  const push = (start, type) => {
    const last = tokens[tokens.length - 1];
    if (!last || last[1] !== type) tokens.push([start, type]);
  };
  if (line.length > MAX_LINE) return { tokens: line ? [[0, null]] : [], state: stack };

  let state = stack;
  let pos = 0;
  let stalls = 0;
  while (pos <= line.length) {
    let frame = state[state.length - 1];
    // an embedded language ends where its host says so, wherever the guest happens to be
    let limit = line.length;
    let endAt = -1;
    for (let i = state.length - 1; i > 0; i -= 1) {
      if (!state[i].end) continue;
      const found = new RegExp(state[i].end.source, state[i].end.flags.replace(/[gy]/g, "") + "g");
      found.lastIndex = pos;
      const match = found.exec(line);
      if (match) { limit = match.index; endAt = i; }
      break;
    }
    if (endAt >= 0 && limit === pos) { state = state.slice(0, endAt); continue; }
    if (pos >= limit) break;

    const grammar = grammarFor(frame.grammar);
    const text = limit === line.length ? line : line.slice(0, limit);
    let match = null;
    let rule = null;
    if (grammar) {
      for (const candidate of rulesFor(grammar, frame)) {
        const regex = toSticky(candidate[0]);
        regex.lastIndex = pos;
        const found = regex.exec(text);
        if (found) { match = found; rule = candidate; break; }
      }
    }
    if (!match) {
      push(pos, null);
      pos += line.codePointAt(pos) > 0xffff ? 2 : 1;
      continue;
    }
    const [, type, action] = rule;
    if (Array.isArray(type)) {
      let at = pos;
      for (let i = 1; i < match.length; i += 1) {
        if (!match[i]) continue;
        push(at, type[i - 1] ?? null);
        at += match[i].length;
      }
    } else if (match[0]) push(pos, typeof type === "function" ? type(match) : type);

    if (action) state = apply(state, action, match, frame);
    if (match[0]) stalls = 0;
    else if (!action || (stalls += 1) > 20) { push(pos, null); pos += 1; }
    pos += match[0].length;
  }
  // rules that match the end of a line (for example, closing a // comment) get one chance
  for (let guard = 0; guard < 10; guard += 1) {
    const frame = state[state.length - 1];
    const grammar = grammarFor(frame.grammar);
    const rule = grammar && rulesFor(grammar, frame).find((r) => r[0].source === "$");
    if (!rule?.[2]) break;
    state = apply(state, rule[2], [""], frame);
  }
  return { tokens, state };
}

function apply(state, action, match, frame) {
  let next = state;
  const value = (v) => (typeof v === "function" ? v(match, frame.data) : v);
  if (action.pop) next = next.slice(0, Math.max(1, next.length - (action.pop === true ? 1 : action.pop)));
  if (action.set) next = [...next.slice(0, -1), { ...next[next.length - 1], state: action.set, data: value(action.data) ?? null }];
  if (action.push && next.length < 60) next = [...next, { grammar: next[next.length - 1].grammar, state: action.push, data: value(action.data) ?? null, end: null }];
  if (action.embed && next.length < 60) next = [...next, { grammar: value(action.embed), state: "root", data: null, end: action.end ? value(action.end) : null }];
  return next;
}

/** Escape a string for use inside a regular expression. */
export const escapeRegExp = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** A Set from a space separated list. */
export const words = (list) => new Set(list.split(" ").filter(Boolean));

/**
 * Classify identifiers: keyword, constant, type, builtin, function call, or plain.
 * @param {{ keywords?: Set<string>, types?: Set<string>, constants?: Set<string>, builtins?: Set<string>, capitalTypes?: boolean, upperConstants?: boolean, caseless?: boolean, calls?: boolean }} sets
 */
export function identifier({ keywords, types, constants, builtins, capitalTypes = true, upperConstants = true, caseless = false, calls = true }) {
  const classify = (match) => {
    const word = caseless ? match[0].toLowerCase() : match[0];
    if (keywords?.has(word)) return "keyword";
    if (constants?.has(word)) return "constant";
    if (types?.has(word)) return "type";
    if (builtins?.has(word)) return "builtin";
    const after = match.input.slice(match.index + match[0].length);
    if (calls && /^\s*(\(|!\s*[([{])/.test(after)) return "function";
    if (upperConstants && word.length > 1 && /^[A-Z][A-Z0-9_]+$/.test(word)) return "constant";
    if (capitalTypes && /^[A-Z]/.test(match[0])) return "type";
    return null;
  };
  classify.words = [keywords, types, constants, builtins].flatMap((set) => [...(set ?? [])]);
  return classify;
}
