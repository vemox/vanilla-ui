import { theme, wearCode } from "../theme.js";
import { DEFAULTS, derive } from "./model.js";
import { decode, encode } from "./codec.js";

export const currentState = () => decode(theme.code) ?? DEFAULTS;

export function wear(state) {
  const derived = derive(state);
  const code = encode(state);
  wearCode(code === encode(DEFAULTS) ? undefined : code, derived);
  return derived;
}
