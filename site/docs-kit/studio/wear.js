import { theme, wearCss } from "../theme.js";
import { DEFAULTS, derive } from "./model.js";
import { decode, difference, encode } from "./codec.js";

export const currentState = () => decode(theme.code) ?? DEFAULTS;
export const siteCss = (built) => difference(built);

export function wear(state) {
  const derived = derive(state);
  const code = encode(state);
  wearCss(code === encode(DEFAULTS) ? { code: undefined, css: undefined } : { code, css: siteCss(derived.built) }, derived);
  return derived;
}
