const boot = globalThis.dkBoot;
if (!boot) throw new Error("Load boot.js in <head> before the kit's modules.");

const root = document.documentElement;
const listeners = new Set();
let saved = boot.read();
let frame = 0;
let timer = 0;
let pending = null;
let derived = null;

export const theme = {
  get scheme() { return root.dataset.theme === "dark" ? "dark" : "light"; },
  get choice() { return saved.scheme ?? "system"; },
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
  saved = { ...saved, scheme: choice };
  root.dataset.theme = boot.scheme(choice);
  keep();
  tell();
}

export function wearCss({ code, css }, from = null, { paint = true } = {}) {
  derived = from;
  saved = paint ? { ...saved, code, css } : { ...saved, code };
  keep();
  if (!paint) { tell(); return; }
  pending = css;
  frame ||= requestAnimationFrame(() => {
    frame = 0;
    boot.paint(pending);
    tell();
  });
}

boot.system.addEventListener("change", () => {
  if (theme.choice !== "system") return;
  root.dataset.theme = boot.scheme("system");
  tell();
});

addEventListener("storage", (event) => {
  if (event.key !== boot.KEY && event.key !== null) return;
  saved = boot.read();
  root.dataset.theme = boot.scheme(saved.scheme);
  derived = null;
  boot.paint(saved.css);
  tell();
});

export const isUntouched = () => {
  try { return localStorage.getItem(boot.KEY) === null; } catch { return false; }
};
