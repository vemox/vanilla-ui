const MARK = "vemox-studio";
const target = () => (location.origin === "null" || location.protocol === "file:" ? "*" : location.origin);

export const send = (to, type, data = {}) => to?.postMessage({ mark: MARK, type, ...data }, target());

export function listen(from, handle) {
  const onMessage = (event) => {
    if (event.source !== from() || event.data?.mark !== MARK || typeof event.data.type !== "string") return;
    if (target() !== "*" && event.origin !== location.origin) return;
    handle(event.data.type, event.data);
  };
  window.addEventListener("message", onMessage);
  return () => window.removeEventListener("message", onMessage);
}
