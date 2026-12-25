/* Which style rules of the kit read which token, from the stylesheets of the page. */
import { sourcesOf } from "./tokens.js";

function eachRule(visit) {
  let readable = false;
  const walk = (rules) => {
    for (const rule of rules) {
      if (rule.selectorText?.includes(".vui-") || rule.selectorText?.includes("[data-vui")) visit(rule);
      if (rule.cssRules?.length) walk(rule.cssRules);
    }
  };
  for (const sheet of document.styleSheets) { try { walk(sheet.cssRules); readable ||= sheet.cssRules.length > 0; } catch { /* a sheet from another origin refuses, and so does every sheet of a page opened from disk */ } }
  return readable;
}
const read = (rule) => new Set([...rule.cssText.matchAll(/var\((--vui-[\w-]+)/g)].flatMap(([, name]) => sourcesOf(name)));

/** { "--vui-primary": 96, ... }: the number of rules that read each token, directly or through a mix; null when the browser hides the styles (file://). */
export function usage() {
  const counts = {};
  return eachRule((rule) => { for (const name of read(rule)) counts[name] = (counts[name] ?? 0) + 1; }) ? counts : null;
}

/** The tokens the style rules of one component on the page read, or null when they cannot be seen. */
export function tokensOf(root) {
  const classes = new Set([root, ...root.querySelectorAll("*")].flatMap((el) => [...el.classList].filter((name) => name.startsWith("vui-"))));
  const found = new Set();
  const readable = eachRule((rule) => {
    if ([...rule.selectorText.matchAll(/\.(vui-[\w-]+)/g)].some(([, name]) => classes.has(name))) for (const name of read(rule)) found.add(name);
  });
  return readable ? [...found] : null;
}
