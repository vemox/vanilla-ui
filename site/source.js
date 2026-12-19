/* Small edits of an options object written as source text, used by the playground knobs. */

/** Split at top level commas, ignoring commas inside brackets and strings. */
export function members(literal) {
  const text = literal.trim().slice(1, -1);
  const parts = [];
  let depth = 0;
  let quote = "";
  let last = 0;
  for (let i = 0; i < text.length; i += 1) {
    const c = text[i];
    if (quote) { if (c === "\\") i += 1; else if (c === quote) quote = ""; continue; }
    if (c === '"' || c === "'") quote = c;
    else if ("([{".includes(c)) depth += 1;
    else if (")]}".includes(c)) depth -= 1;
    else if (!depth && c === ",") { parts.push(text.slice(last, i)); last = i + 1; }
  }
  parts.push(text.slice(last));
  return parts.map((part) => part.trim()).filter(Boolean);
}

const keyOf = (member) => /^(\w+)\s*(?::|$)/.exec(member)?.[1];

/** The literal value written for `name`, if it is a plain string, number or boolean. */
export function readMember(literal, name) {
  const found = members(literal).find((member) => keyOf(member) === name);
  const value = found?.slice(found.indexOf(":") + 1).trim();
  if (value === undefined) return undefined;
  try { return JSON.parse(value); } catch { return undefined; }
}

/** `literal` with every key of `overrides` set. */
export function withMembers(literal, overrides) {
  const list = members(literal);
  for (const [name, value] of Object.entries(overrides)) {
    const written = `${name}: ${JSON.stringify(value)}`;
    const at = list.findIndex((member) => keyOf(member) === name);
    if (at < 0) list.push(written);
    else list[at] = written;
  }
  if (!list.length) return "{}";
  const line = `{ ${list.join(", ")} }`;
  return line.length <= 80 ? line : `{\n  ${list.join(",\n  ")},\n}`;
}
