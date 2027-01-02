(() => {
  const KEY = "vemox-docs:theme";
  const root = document.documentElement;
  const read = () => {
    try {
      const value = JSON.parse(localStorage.getItem(KEY) ?? "null");
      return value && typeof value === "object" ? value : {};
    } catch {
      return {};
    }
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
  globalThis.dkBoot = { KEY, fresh, read, scheme, system };
})();
