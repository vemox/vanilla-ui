(() => {
  const KEY = "vemox-docs:theme";
  const NAME = /^--dk-[\w-]+$/;
  const UNSAFE = /[;{}<>\\@]|\/\*|url|image-set|expression|javascript/i;
  const root = document.documentElement;
  const read = () => {
    try {
      const value = JSON.parse(localStorage.getItem(KEY) ?? "null");
      return value && typeof value === "object" ? value : {};
    } catch {
      return {};
    }
  };
  const lines = (values) => Object.entries(values && typeof values === "object" ? values : {})
    .filter(([name, value]) => NAME.test(name) && typeof value === "string" && value.length <= 400 && !UNSAFE.test(value))
    .map(([name, value]) => `${name}:${value};`).join("");
  const paint = (css) => {
    let style = document.getElementById("dk-theme");
    if (!css) { style?.remove(); return; }
    if (!style) {
      style = document.createElement("style");
      style.id = "dk-theme";
      document.head.append(style);
    }
    style.textContent = `:root:root,[data-theme][data-theme]{${lines(css.shared)}}`
      + `:root:not([data-theme="dark"]),[data-theme="light"][data-theme]{${lines(css.light)}}`
      + `:root[data-theme="dark"],[data-theme="dark"][data-theme]{${lines(css.dark)}}`
      + `@media (prefers-reduced-motion:no-preference){:root:root{${lines(css.motion)}}}`;
  };
  const system = matchMedia("(prefers-color-scheme: dark)");
  const scheme = (choice) => (choice === "dark" ? "dark" : choice === "light" ? "light" : system.matches ? "dark" : "light");
  const stored = () => { try { return localStorage.getItem(KEY) !== null; } catch { return true; } };
  const fresh = !stored();
  const saved = read();
  const resolved = scheme(saved.scheme);
  if (saved.scheme !== resolved) {
    saved.scheme = resolved;
    try { localStorage.setItem(KEY, JSON.stringify(saved)); } catch { /* the page still paints the resolved choice */ }
  }
  root.dataset.theme = resolved;
  if (saved.css) paint(saved.css);
  globalThis.dkBoot = { KEY, fresh, read, paint, scheme, system };
})();
