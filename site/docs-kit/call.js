import { h } from "./dom.js";

let serial = 0;

function choiceSlot(arg, get, set, plain) {
  const id = `dk-choice-${serial += 1}`;
  const list = h("ul", { class: "dk-choice", id, popover: "auto", role: "listbox", tabindex: "-1", "aria-label": arg.key });
  const text = h("span");
  const button = h("button", { type: "button", class: "dk-slot", "aria-haspopup": "listbox", "aria-expanded": "false", "aria-controls": id }, text);
  let at = 0;
  const show = () => {
    text.textContent = plain ? get() : JSON.stringify(get());
    button.setAttribute("aria-label", `${arg.key}: ${get()}. Change`);
  };
  const mark = (next) => {
    at = (next + arg.choices.length) % arg.choices.length;
    [...list.children].forEach((item, i) => item.toggleAttribute("data-active", i === at));
    list.setAttribute("aria-activedescendant", `${id}-${at}`);
    list.children[at].scrollIntoView({ block: "nearest" });
  };
  const pick = (value) => { set(value); show(); list.hidePopover(); button.focus(); };
  const open = () => {
    list.replaceChildren(...arg.choices.map((choice, i) => h("li", { id: `${id}-${i}`, role: "option", "aria-selected": String(choice === get()), onclick: () => pick(choice), onpointermove: () => { if (at !== i) mark(i); } }, choice)));
    list.showPopover();
    const box = button.getBoundingClientRect();
    const size = list.getBoundingClientRect();
    list.style.left = `${Math.max(8, Math.min(box.left, innerWidth - size.width - 8))}px`;
    const below = box.bottom + 6 + size.height < innerHeight;
    list.style.top = `${below ? box.bottom + 6 : Math.max(8, box.top - size.height - 6)}px`;
    list.style.transformOrigin = below ? "0 0" : "0 100%";
    list.focus();
    mark(Math.max(0, arg.choices.indexOf(get())));
  };
  button.addEventListener("click", open);
  button.addEventListener("keydown", (event) => { if (event.key === "ArrowDown" || event.key === "ArrowUp") { event.preventDefault(); open(); } });
  list.addEventListener("toggle", (event) => button.setAttribute("aria-expanded", String(event.newState === "open")));
  list.addEventListener("keydown", (event) => {
    if (event.key === "ArrowDown") mark(at + 1);
    else if (event.key === "ArrowUp") mark(at - 1);
    else if (event.key === "Home") mark(0);
    else if (event.key === "End") mark(arg.choices.length - 1);
    else if (event.key === "Enter" || event.key === " ") pick(arg.choices[at]);
    else if (event.key === "Tab") { list.hidePopover(); return; }
    else if (/^[a-z0-9]$/i.test(event.key)) {
      const found = arg.choices.findIndex((choice, i) => i !== at && choice.toLowerCase().startsWith(event.key.toLowerCase()));
      if (found >= 0) mark(found);
    } else return;
    event.preventDefault();
  });
  show();
  return h("span", { class: "dk-slot-wrap" }, button, list);
}

function textSlot(arg, get, set) {
  const field = h("span", { class: "dk-slot__text", role: "textbox", contenteditable: "plaintext-only", spellcheck: "false", "aria-label": arg.key, tabindex: "0" }, get());
  field.addEventListener("input", () => set(field.textContent.replace(/\s+/g, " ").slice(0, 40)));
  field.addEventListener("keydown", (event) => { if (event.key === "Enter" || event.key === "Escape") { event.preventDefault(); field.blur(); } });
  field.addEventListener("blur", () => { field.textContent = get(); });
  return h("span", { class: "dk-slot", "data-text": true, onclick: () => field.focus() }, '"', field, '"');
}

export function numberSlot({ label, min, max, step = 1 }, get, set) {
  const field = h("span", { class: "dk-slot", "data-number": true, role: "spinbutton", tabindex: "0", "aria-label": label, "aria-valuemin": min, "aria-valuemax": max });
  const digits = Math.max(0, Math.ceil(-Math.log10(step)));
  const show = () => { field.textContent = String(get()); field.setAttribute("aria-valuenow", String(get())); };
  const put = (value) => {
    const next = Number(Math.min(max, Math.max(min, Math.round(value / step) * step)).toFixed(digits));
    if (next === get()) return;
    set(next);
    show();
  };
  let start = null;
  field.addEventListener("pointerdown", (event) => {
    if (event.button) return;
    start = { x: event.clientX, value: get() };
    field.setPointerCapture(event.pointerId);
    field.focus();
  });
  field.addEventListener("pointermove", (event) => { if (start) put(start.value + (event.clientX - start.x) / Math.max(2, 240 / ((max - min) / step)) * step); });
  for (const name of ["pointerup", "pointercancel"]) field.addEventListener(name, () => { start = null; });
  field.addEventListener("keydown", (event) => {
    const by = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1, PageUp: 10, PageDown: -10 }[event.key];
    if (by) put(get() + by * step);
    else if (event.key === "Home") put(min);
    else if (event.key === "End") put(max);
    else return;
    event.preventDefault();
  });
  show();
  return field;
}

function flagSlot(arg, get, set) {
  const button = h("button", { type: "button", class: "dk-slot" });
  const show = () => { button.textContent = String(get()); button.setAttribute("aria-label", `${arg.key}: ${get()}. Switch`); };
  button.addEventListener("click", () => { set(!get()); show(); });
  show();
  return button;
}

const quiet = (text) => h("span", { class: "dk-call__quiet" }, text);
const tagOf = (el) => {
  if (!el) return "";
  const text = el.cloneNode(false).outerHTML.replace(/<\/[\w-]+>$/, "").replace(/ (?:style|id)="[^"]*"/g, "");
  return text.length > 150 ? `${text.slice(0, 146)} …>` : text;
};

export function livingCall(calls, { onChange } = {}) {
  let call = calls[0];
  let values = {};
  let live = null;
  let resize = () => {};
  const line = h("div", { class: "dk-call", role: "group", "aria-label": "Editable function call" });
  const stage = h("div", { class: "dk-call__stage", role: "group", "aria-label": "What the call returns" });
  const returned = h("code", { class: "dk-call__tag" });

  const report = () => { returned.textContent = tagOf(live?.node?.() ?? stage.firstElementChild); onChange?.(call, values); };
  const update = () => {
    if (live?.update) live.update(values);
    else { live?.destroy?.(); stage.replaceChildren(); live = call.mount(stage, values); }
    report();
  };
  const slot = (arg) => {
    const get = () => values[arg.key];
    const set = (value) => { values[arg.key] = value; update(); };
    if (arg.type === "choice") return choiceSlot(arg, get, set);
    if (arg.type === "text") return textSlot(arg, get, set);
    if (arg.type === "flag") return flagSlot(arg, get, set);
    if (arg.type === "number") return numberSlot({ label: arg.key, ...arg }, get, set);
    return h("span", { class: "dk-call__list" }, quiet("["), values[arg.key].map((_, i) => [i ? quiet(", ") : null, numberSlot({ label: `${arg.key}, value ${i + 1}`, ...arg }, () => values[arg.key][i], (value) => { values[arg.key] = values[arg.key].with(i, value); update(); })]), quiet("]"));
  };
  const draw = () => {
    values = Object.fromEntries(call.args.map((arg) => [arg.key, Array.isArray(arg.value) ? [...arg.value] : arg.value]));
    const names = { key: "function", choices: calls.map((one) => one.name) };
    const name = choiceSlot(names, () => call.name, (next) => { live?.destroy?.(); live = null; stage.replaceChildren(); call = calls.find((one) => one.name === next); draw(); line.querySelector(".dk-slot").focus(); }, true);
    line.replaceChildren(h("span", { class: "dk-call__part" }, call.create ? quiet("new ") : null, name, quiet(call.create ? "(el, { " : "({ ")),
      ...call.args.map((arg, i) => h("span", { class: "dk-call__part" }, h("span", { class: "dk-call__key" }, `${arg.key}: `), slot(arg), quiet(i < call.args.length - 1 ? ", " : ""))),
      h("span", { class: "dk-call__part" }, quiet(" })")));
    stage.dataset.call = call.name;
    stage.toggleAttribute("data-wide", Boolean(call.wide));
    live = call.mount(stage, values);
    report();
    if (line.isConnected) resize();
  };
  const size = () => {
    const room = line.clientWidth - parseFloat(getComputedStyle(line).paddingLeft) * 2;
    if (room < 600) { line.style.removeProperty("--dk-call-size"); return; }
    const ghost = line.cloneNode(true);
    ghost.style.cssText = "position:absolute;visibility:hidden;width:max-content;white-space:nowrap;padding:0;--dk-call-size:100px";
    ghost.setAttribute("aria-hidden", "true");
    ghost.inert = true;
    for (const list of ghost.querySelectorAll("ul")) list.remove();
    const slots = ghost.querySelectorAll(".dk-call__part:not(:first-child) .dk-slot");
    call.args.forEach((arg, i) => { if (arg.type === "choice") slots[i].textContent = JSON.stringify([...arg.choices].sort((a, b) => b.length - a.length)[0]); });
    line.after(ghost);
    const wide = ghost.offsetWidth;
    ghost.remove();
    line.style.setProperty("--dk-call-size", `${Math.min(120, Math.floor(room / wide * 98))}px`);
  };
  const watch = new ResizeObserver(size);
  watch.observe(line);
  document.fonts?.ready.then(size);
  resize = size;
  draw();
  return { line, stage, returned, fit: size, destroy() { watch.disconnect(); live?.destroy?.(); } };
}
