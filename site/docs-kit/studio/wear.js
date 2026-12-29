import { theme, wearCss } from "../theme.js";
import { DEFAULTS, derive } from "./model.js";
import { decode, difference, encode } from "./codec.js";

export const currentState = () => decode(theme.code) ?? DEFAULTS;

const toDocs = (value) => (typeof value === "string" ? value.replaceAll("--vui-", "--dk-") : value);
const asDocs = (bag) => Object.fromEntries(Object.entries(bag ?? {}).map(([name, value]) => [toDocs(name), toDocs(value)]));

/** Chrome paint. Library token names stay in the model; the shell only receives `--dk-*`. */
export const siteCss = (built) => {
  const css = difference(built);
  return { shared: asDocs(css.shared), light: asDocs(css.light), dark: asDocs(css.dark), motion: asDocs(css.motion) };
};

export function wear(state, { chrome = true } = {}) {
  const derived = derive(state);
  const code = encode(state);
  const untouched = code === encode(DEFAULTS);
  const css = untouched ? undefined : siteCss(derived.built);
  if (chrome) wearCss(untouched ? { code: undefined, css: undefined } : { code, css }, derived);
  else wearCss({ code: untouched ? undefined : code }, derived, { paint: false });
  return derived;
}
