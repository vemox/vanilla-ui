import { sourcesOf, TOKEN } from "../../docs-kit/studio/tokens.js";

export { TOKEN };

const classesOf = (el) => [...el.classList].filter((name) => name.startsWith("vui-"));

export function tokensIn(root) {
  const classes = new Set([root, ...root.querySelectorAll("*")].flatMap(classesOf));
  const names = new Set();
  const visit = (rules) => {
    for (const rule of rules) {
      if ([...(rule.selectorText ?? "").matchAll(/\.(vui-[\w-]+)/g)].some(([, name]) => classes.has(name))) {
        for (const [, name] of rule.cssText.matchAll(/var\((--vui-[\w-]+)/g)) for (const source of sourcesOf(name)) names.add(source);
      }
      if (rule.cssRules) visit(rule.cssRules);
    }
  };
  for (const sheet of document.styleSheets) {
    try { visit(sheet.cssRules); } catch { continue; }
  }
  return names;
}
