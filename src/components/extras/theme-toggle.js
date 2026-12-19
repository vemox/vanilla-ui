import { msg } from "../../core/i18n.js";
import { AppIcon } from "../../core/icons.js";
import { Disposer } from "../../core/lifecycle.js";
import { getTheme, onThemeChange, setTheme } from "../../themes/theme-manager.js";
import { transitionTheme } from "../../themes/theme-transitions.js";
import { Button } from "../actions/button.js";
import { wrap } from "./actions-shared.js";

const MODES = ["light", "dark", "system"];

const ICONS = { light: "sun", dark: "moon", system: "monitor" };

/**
 * Button that cycles the theme: light, dark, system. Stays in step when the theme is changed elsewhere.
 * @param {{ labels?: Record<string,string>, variant?: string, size?: string, transition?: string, iconOnly?: boolean, onChange?: (preference: string) => void }} options `transition` animates the change;
 *   `iconOnly` shows only the icon of the current mode, with "Theme: Dark" (and so on) as its accessible name
 */
export function ThemeToggle({ labels = { light: msg("Light"), dark: msg("Dark"), system: msg("System") }, variant = "outline", size = "md", transition, iconOnly = false, onChange } = {}) {
  const disposer = new Disposer();
  const button = Button({ ...(iconOnly ? { iconOnly: true, ariaLabel: msg("Theme"), iconStart: AppIcon({ name: "palette" }) } : { label: msg("Theme") }), variant, size, onClick: (event) => {
    const next = MODES[(MODES.indexOf(getTheme().preference) + 1) % MODES.length];
    if (transition) transitionTheme(next, { transition, origin: event }).then(sync);
    else setTheme(next);
    sync();
    onChange?.(next);
  } });
  function sync() {
    const { preference } = getTheme();
    const name = msg("Theme: {name}", { name: labels[preference] ?? preference });
    const icon = AppIcon({ name: ICONS[preference] ?? "palette" });
    button.update(iconOnly ? { ariaLabel: name, iconStart: icon } : { label: name, iconStart: icon });
  }
  disposer.add(onThemeChange(sync));
  disposer.add(() => button.destroy());
  sync();
  return wrap("theme-toggle", disposer, { button }, button);
}
