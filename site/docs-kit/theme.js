const boot = globalThis.dkBoot;
if (!boot) throw new Error("Load boot.js in <head> before the kit's modules.");

const root = document.documentElement;
const listeners = new Set();
let saved = boot.read();
let timer = 0;
let derived = null;

const chosen = (value) => (value === "dark" ? "dark" : "light");

export const theme = {
  get scheme() { return root.dataset.theme === "dark" ? "dark" : "light"; },
  get choice() { return chosen(saved.scheme); },
  get code() { return saved.code ?? null; },
};

function tell() {
  for (const run of listeners) run(theme, derived);
}

function keep() {
  clearTimeout(timer);
  timer = setTimeout(() => {
    try { localStorage.setItem(boot.KEY, JSON.stringify(saved)); } catch { return; }
  }, 120);
}

export function onTheme(run) {
  listeners.add(run);
  return () => listeners.delete(run);
}

export function setScheme(choice) {
  const next = chosen(choice);
  saved = { ...saved, scheme: next };
  root.dataset.theme = next;
  keep();
  tell();
}

export function wearCode(code, from = null) {
  derived = from;
  saved = { scheme: saved.scheme, code };
  keep();
  tell();
}

addEventListener("storage", (event) => {
  if (event.key !== boot.KEY && event.key !== null) return;
  saved = boot.read();
  root.dataset.theme = chosen(saved.scheme);
  derived = null;
  tell();
});

export const isUntouched = () => boot.fresh;
