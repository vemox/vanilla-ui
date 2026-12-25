/*
 * Light or dark: the only choice the site itself offers. The switch is the kit's ThemeSwitcher, limited to two names; the other
 * themes stay registered for the demos of the theme components.
 */
const KEY = "vui-theme";
const SCHEMES = ["light", "dark"];
const chosen = () => { try { const value = localStorage.getItem(KEY); return SCHEMES.includes(value) ? value : null; } catch { return null; } };

/** Start with the stored choice; without one, with what the system asks for, and follow the system until the reader chooses. */
export function startScheme({ getTheme, initTheme, setTheme }) {
  const system = matchMedia("(prefers-color-scheme: dark)");
  const wanted = () => (system.matches ? "dark" : "light");
  let ready = false;
  initTheme({ defaultTheme: wanted(), persistence: { load: chosen, save(name) { if (!ready || !SCHEMES.includes(name)) return; try { localStorage.setItem(KEY, name); } catch { /* for this visit only */ } } } });
  ready = true;
  // a theme picked in a demo (say Nord, or the kit's own "system") is left alone
  system.addEventListener("change", () => { if (!chosen() && SCHEMES.includes(getTheme().preference)) setTheme(wanted(), { persist: false }); });
}

export const schemeSwitch = ({ ThemeSwitcher }) => ThemeSwitcher({ label: "Theme", themes: SCHEMES, iconOnly: true, transition: "circle", duration: 420, showTransitions: false });
