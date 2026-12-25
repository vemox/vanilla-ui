/* Messages between the theme studio and its preview frames. Both are pages of this site; anything else is ignored. */
const MARK = "vui-studio";
/** file:// pages have the origin "null", which cannot be named as a target; there the frame check alone decides. */
const target = () => (location.origin === "null" || location.protocol === "file:" ? "*" : location.origin);

export const send = (to, type, data = {}) => to?.postMessage({ mark: MARK, type, ...data }, target());

/** Calls `handle(type, data)` for messages from `from()`. @returns {() => void} stop listening */
export function listen(from, handle) {
  const onMessage = (event) => {
    if (event.source !== from() || event.data?.mark !== MARK || typeof event.data.type !== "string") return;
    if (target() !== "*" && event.origin !== location.origin) return;
    handle(event.data.type, event.data);
  };
  window.addEventListener("message", onMessage);
  return () => window.removeEventListener("message", onMessage);
}
