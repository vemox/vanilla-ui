/** True when the user asked the system for less motion. JavaScript animations check this; CSS ones use the media query. */
import { peekConfig } from "./config.js";

export const prefersReducedMotion = () => peekConfig("motion").reducedMotion === "always" || Boolean(globalThis.matchMedia?.("(prefers-reduced-motion: reduce)").matches);
