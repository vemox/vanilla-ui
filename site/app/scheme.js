import { onTheme, setScheme, theme } from "../docs-kit/theme.js";

const NAMES = ["light", "dark"];

export function followScheme({ getTheme, initTheme, onThemeChange, setTheme }) {
  let following = false;
  initTheme({ defaultTheme: theme.scheme, persistence: "none" });
  onTheme(() => {
    const { preference } = getTheme();
    const demoTheme = theme.choice === "system" && !NAMES.includes(preference);
    if (demoTheme || preference === theme.scheme) return;
    following = true;
    setTheme(theme.scheme, { persist: false });
    following = false;
  });
  onThemeChange(() => {
    const { preference, previewing } = getTheme();
    if (!following && !previewing && NAMES.includes(preference) && preference !== theme.choice) setScheme(preference);
  });
}

export function offerLightAndDarkOnly(root) {
  const groups = [...root.querySelectorAll(".dk-scheme")];
  const mark = () => {
    for (const button of root.querySelectorAll(".dk-scheme [data-choice]")) {
      const on = button.dataset.choice === theme.scheme;
      button.setAttribute("aria-checked", String(on));
      button.tabIndex = on ? 0 : -1;
    }
  };
  for (const group of groups) {
    group.querySelector('[data-choice="system"]').remove();
    group.addEventListener("keydown", (event) => {
      if (!event.key.startsWith("Arrow")) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      const other = [...group.children].find((button) => button !== document.activeElement);
      other.focus();
      other.click();
    }, true);
  }
  onTheme(mark);
  mark();
}
