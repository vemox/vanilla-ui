import { onTheme, setScheme, theme } from "../docs-kit/theme.js";

const NAMES = ["light", "dark"];

export function followScheme({ getTheme, initTheme, onThemeChange, setTheme }) {
  let following = false;
  initTheme({ defaultTheme: theme.scheme, persistence: "none" });
  onTheme(() => {
    const { preference } = getTheme();
    if (preference === theme.scheme) return;
    following = true;
    setTheme(theme.scheme, { persist: false });
    following = false;
  });
  onThemeChange(() => {
    const { preference, previewing } = getTheme();
    if (!following && !previewing && NAMES.includes(preference) && preference !== theme.choice) setScheme(preference);
  });
}
