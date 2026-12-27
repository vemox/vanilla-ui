export function h(tag, props, ...children) {
  const el = document.createElement(tag);
  for (const [key, value] of Object.entries(props ?? {})) {
    if (value === null || value === undefined || value === false) continue;
    if (key.startsWith("on") && typeof value === "function") el.addEventListener(key.slice(2).toLowerCase(), value);
    else if (key === "class") el.className = value;
    else if (key === "style") for (const [name, one] of Object.entries(value)) el.style.setProperty(name, one);
    else if (value === true) el.setAttribute(key, "");
    else el.setAttribute(key, String(value));
  }
  el.append(...children.flat(3).filter((child) => child !== null && child !== undefined && child !== false));
  return el;
}

export const icon = (name) => h("app-icon", { name });
export const slug = (text) => String(text).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
export const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
export const isMac = () => /Mac|iPhone|iPad/.test(navigator.platform);

export function toast(text) {
  document.querySelector(".dk-toast")?.remove();
  const el = h("div", { class: "dk-toast", role: "status" });
  (document.querySelector("dialog[open]") ?? document.body).append(el);
  el.textContent = text;
  setTimeout(() => el.remove(), 3200);
}

export async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const area = h("textarea", { class: "dk-hidden", "aria-hidden": "true", tabindex: "-1" });
    area.value = text;
    const back = document.activeElement;
    (document.querySelector("dialog[open]") ?? document.body).append(area);
    area.select();
    const done = document.execCommand("copy");
    area.remove();
    back?.focus({ preventScroll: true });
    return done;
  }
}

export function copyButton(read, { name = "", quiet = false } = {}) {
  const label = h("span", {}, "Copy");
  const status = h("span", { class: "dk-hidden", role: "status" });
  const button = h("button", { type: "button", class: "dk-btn", "data-quiet": quiet, "aria-label": name ? `Copy ${name}` : null }, label);
  let timer = 0;
  button.addEventListener("click", async () => {
    const done = await copyText(read());
    label.textContent = done ? "Copied" : "Copy failed";
    status.textContent = done ? "Copied" : "The browser blocked the clipboard. Select the text and copy it.";
    button.dataset.state = done ? "done" : "failed";
    if (!done) toast("The browser blocked the clipboard. Select the text and copy it.");
    clearTimeout(timer);
    timer = setTimeout(() => {
      label.textContent = "Copy";
      status.textContent = "";
      delete button.dataset.state;
    }, 1800);
  });
  button.style.setProperty("min-width", "5.25rem");
  return h("span", { class: "dk-copy" }, button, status);
}
