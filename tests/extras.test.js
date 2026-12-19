import { afterEach, describe, expect, it, vi } from "vitest";
import * as ui from "../src/index.js";

const mount = (el) => document.body.appendChild(el);
afterEach(() => { for (const el of document.querySelectorAll("[data-vui]")) el.destroy?.(); vi.useRealTimers(); });
const key = (el, k, init = {}) => el.dispatchEvent(new KeyboardEvent("keydown", { key: k, bubbles: true, cancelable: true, ...init }));
const type = (el, value) => { el.value = value; el.dispatchEvent(new Event("input", { bubbles: true })); };
const button = (root, name) => [...root.querySelectorAll("button")].find((b) => (b.getAttribute("aria-label") ?? b.textContent).includes(name));
const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

describe("actions", () => {
  it("CopyButton copies and reports success or failure", async () => {
    const writeText = vi.fn().mockResolvedValueOnce().mockRejectedValueOnce(new Error("denied"));
    Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText } });
    const onCopy = vi.fn();
    const el = mount(ui.CopyButton({ text: "abc", onCopy }));
    await el.copy();
    expect([writeText.mock.calls[0][0], el.querySelector("[role=status]").textContent]).toEqual(["abc", "Copied"]);
    await el.copy();
    expect(onCopy.mock.calls).toEqual([[true], [false]]);
    expect(() => ui.CopyButton({})).toThrow(/text/);
  });
  it("BackToTop appears past the threshold", () => {
    const box = mount(document.createElement("div"));
    const el = mount(ui.BackToTop({ target: box, threshold: 10 }));
    expect(el.hidden).toBe(true);
    box.scrollTop = 50;
    box.dispatchEvent(new Event("scroll"));
    expect(el.hidden).toBe(false);
  });
  it("ThemeToggle cycles light, dark, system and follows outside changes", () => {
    ui.setTheme("light");
    const el = mount(ui.ThemeToggle());
    el.button.click();
    expect([ui.getTheme().preference, el.textContent.includes("Dark")]).toEqual(["dark", true]);
    ui.setTheme("system");
    expect(el.textContent).toContain("System");
  });
  it("FullscreenButton is disabled where fullscreen is unavailable", () => {
    expect(mount(ui.FullscreenButton()).button.disabled).toBe(true);
  });
});

describe("inputs", () => {
  it("passwordScore and the strength field", () => {
    expect([ui.passwordScore(""), ui.passwordScore("abc"), ui.passwordScore("Abcdef1!"), ui.passwordScore("Abcdefghijklmn1!")]).toEqual([0, 1, 4, 4]);
    const el = mount(ui.PasswordStrengthInput({ label: "Password" }));
    type(el.control, "abc");
    expect([el.validate(), el.textContent]).toEqual([false, expect.stringContaining("Weak")]);
    button(el, "Show password").click(); // an eye button inside the field, as in PasswordInput
    expect([el.control.type, button(el, "Hide password")?.getAttribute("aria-pressed")]).toEqual(["text", "true"]);
    expect(el.querySelector(".vui-input .vui-input__action .vui-icon")).not.toBeNull();
  });
  it("NumberStepper steps without float drift and respects bounds", () => {
    const onChange = vi.fn();
    const el = mount(ui.NumberStepper({ label: "Qty", step: 0.1, min: 0, max: 0.3, defaultValue: 0.2, onChange }));
    button(el, "Increase").click();
    expect([el.getValue(), button(el, "Increase").disabled]).toEqual([0.3, true]);
    type(el.control, "9");
    expect(el.validate()).toBe(false);
    el.setValue(null);
    expect([el.getValue(), onChange.mock.calls.length]).toEqual([null, 2]);
  });
  it("parseAmount and CurrencyInput follow the locale", () => {
    expect([ui.parseAmount("1.234,50 €", "de-DE"), ui.parseAmount("1,234.50", "en-US"), ui.parseAmount("x", "en-US")]).toEqual([1234.5, 1234.5, null]);
    const el = mount(ui.CurrencyInput({ label: "Price", locale: "de-DE", name: "price", defaultValue: 1234.5 }));
    expect(el.control.value).toMatch(/1\.234,50/);
    el.control.focus();
    expect(el.control.value).toBe("1234,5");
    type(el.control, "7,25");
    expect([el.getValue(), el.querySelector("input[type=hidden]").value]).toEqual([7.25, "7.25"]);
  });
  it("DurationInput returns total minutes", () => {
    const el = mount(ui.DurationInput({ label: "Length", defaultValue: 90 }));
    const [hours, minutes] = el.querySelectorAll("input[type=number]");
    expect([hours.value, minutes.value]).toEqual(["1", "30"]);
    type(hours, "2");
    expect(el.getValue()).toBe(150);
  });
  it("ColorSwatchPicker and RadioCards are radio groups with a required rule", () => {
    for (const make of [ui.ColorSwatchPicker, ui.RadioCards]) {
      const onChange = vi.fn();
      const el = mount(make({ label: "Pick", required: true, options: [{ value: "red", label: "Red" }, { value: "blue", label: "Blue" }], onChange }));
      expect(el.validate()).toBe(false);
      el.querySelectorAll("input[type=radio]")[1].click();
      expect([el.getValue(), el.validate(), onChange.mock.calls[0][0]]).toEqual(["blue", true, "blue"]);
    }
  });
  it("SignaturePad is empty until drawn, can be set, cleared and required", () => {
    HTMLCanvasElement.prototype.getContext = () => null;
    const el = mount(ui.SignaturePad({ label: "Signature", required: true, name: "sig" }));
    expect(el.validate()).toBe(false);
    el.setValue("data:image/png;base64,AAAA");
    expect([el.validate(), el.querySelector("canvas").getAttribute("aria-label")]).toEqual([true, expect.stringContaining("signed")]);
    button(el, "Clear").click();
    expect(el.getValue()).toBe("");
  });
  it("MonthPicker needs both parts", () => {
    const el = mount(ui.MonthPicker({ label: "Expiry", fromYear: 2026, toYear: 2028 }));
    const [month, year] = el.querySelectorAll("select");
    month.value = "03";
    month.dispatchEvent(new Event("change", { bubbles: true }));
    expect([el.getValue(), el.validate(), month.value]).toEqual(["", false, "03"]);
    year.value = "2027";
    year.dispatchEvent(new Event("change", { bubbles: true }));
    expect([el.getValue(), el.validate()]).toEqual(["2027-03", true]);
  });
  it("DateTimePicker joins date and time and resets", () => {
    const el = mount(ui.DateTimePicker({ label: "Start", name: "start", defaultValue: "2026-03-04T09:30" }));
    expect(el.getValue()).toBe("2026-03-04T09:30");
    el.setValue("2026-05-06T10:00");
    expect(el.querySelector("input[name=start]").value).toBe("2026-05-06T10:00");
    el.reset();
    expect(el.getValue()).toBe("2026-03-04T09:30");
  });
  it("ListBox selects by keyboard, single and multiple", () => {
    const options = [{ value: "a", label: "Apple" }, { value: "b", label: "Banana", disabled: true }, { value: "c", label: "Cherry" }];
    const single = mount(ui.ListBox({ label: "Fruit", options }));
    single.control.focus();
    key(single.control, "ArrowDown");
    expect(single.getValue()).toBe("c");
    key(single.control, "a");
    expect(single.getValue()).toBe("a");
    const multi = mount(ui.ListBox({ label: "Fruits", options, multiple: true, name: "f" }));
    multi.control.focus();
    key(multi.control, " ");
    key(multi.control, "End");
    key(multi.control, " ");
    expect(multi.getValue()).toEqual(["a", "c"]);
    expect(multi.querySelectorAll("input[name=f]")).toHaveLength(2);
  });
  it("TransferList moves selected items both ways", () => {
    const el = mount(ui.TransferList({ label: "Columns", options: [{ value: "a", label: "A" }, { value: "b", label: "B" }] }));
    el.querySelectorAll("[role=option]")[1].click();
    button(el, "Add selected").click();
    expect(el.getValue()).toEqual(["b"]);
    el.querySelectorAll("[role=listbox]")[1].querySelector("[role=option]").click();
    button(el, "Remove selected").click();
    expect(el.getValue()).toEqual([]);
  });
  it("MentionInput suggests after the trigger and inserts the name", () => {
    const onMention = vi.fn();
    const el = mount(ui.MentionInput({ label: "Comment", people: [{ value: "1", label: "Ada" }, { value: "2", label: "Alan" }], onMention }));
    el.control.value = "hi @al";
    el.control.setSelectionRange(6, 6);
    el.control.dispatchEvent(new Event("input", { bubbles: true }));
    expect(document.querySelectorAll("[role=option]")).toHaveLength(1);
    key(el.control, "Enter");
    expect([el.getValue(), onMention.mock.calls[0][0].value]).toEqual(["hi @Alan ", "2"]);
    type(el.control, "mail@example");
    expect(el.control.hasAttribute("data-open")).toBe(false);
  });
});

describe("form structure", () => {
  it("ErrorSummary lists invalid fields and moves focus to them", () => {
    const form = mount(document.createElement("form"));
    const name = ui.Input({ label: "Name", required: true });
    const summary = ui.ErrorSummary();
    form.append(summary, name);
    summary.show(ui.validateForm(form).invalid);
    expect([summary.hidden, document.activeElement, summary.textContent]).toEqual([false, summary, expect.stringContaining("Name: This field is required.")]);
    summary.querySelector("button").click();
    expect(document.activeElement).toBe(name.control);
    summary.show([]);
    expect(summary.hidden).toBe(true);
  });
  it("FormSection disables its controls as a group", () => {
    const input = ui.Input({ label: "X" });
    const el = mount(ui.FormSection({ title: "Account", children: input }));
    el.setDisabled(true);
    expect(input.control.matches(":disabled")).toBe(true);
  });
});

describe("navigation", () => {
  it("Toolbar has one tab stop and arrow keys move", () => {
    const el = mount(ui.Toolbar({ label: "Format", items: [ui.Button({ label: "A" }), ui.Button({ label: "B" })] }));
    const [a, b] = el.querySelectorAll("button");
    expect([a.tabIndex, b.tabIndex]).toEqual([0, -1]);
    a.focus();
    key(a, "ArrowRight");
    expect([document.activeElement, b.tabIndex]).toEqual([b, 0]);
  });
  it("Menubar moves between menus, also while one is open", () => {
    const el = mount(ui.Menubar({ label: "App", menus: [{ label: "File", items: [{ label: "New" }] }, { label: "Edit", items: [{ label: "Undo" }] }] }));
    const [file, edit] = el.querySelectorAll(".vui-menubar__item");
    file.focus();
    key(file, "ArrowRight");
    expect(document.activeElement).toBe(edit);
    key(edit, "ArrowDown");
    key(document.activeElement, "ArrowRight");
    expect([file.getAttribute("aria-expanded"), edit.getAttribute("aria-expanded")]).toEqual(["true", "false"]);
  });
  it("TableOfContents links headings and focuses them", () => {
    const article = mount(document.createElement("article"));
    article.innerHTML = "<h2>One</h2><p></p><h3>Two</h3>";
    const el = mount(ui.TableOfContents({ target: article }));
    const links = el.querySelectorAll("a");
    expect([...links].map((a) => a.textContent)).toEqual(["One", "Two"]);
    links[1].click();
    expect([document.activeElement.textContent, links[1].getAttribute("aria-current")]).toEqual(["Two", "location"]);
  });
  it("BottomNavigation marks the current destination", () => {
    const onNavigate = vi.fn();
    const el = mount(ui.BottomNavigation({ items: [{ id: "a", label: "A" }, { id: "b", label: "B", badge: 2 }], onNavigate }));
    el.querySelectorAll("a")[1].click();
    expect([el.querySelector("[aria-current=page]").dataset.id, onNavigate.mock.calls[0][0].id]).toEqual(["b", "b"]);
  });
  it("SkipLink focuses its target", () => {
    const main = mount(document.createElement("main"));
    const el = mount(ui.SkipLink({ target: main }));
    el.click();
    expect([document.activeElement, el.getAttribute("href")]).toEqual([main, `#${main.id}`]);
  });
  it("Wizard validates each step before moving on", async () => {
    const onFinish = vi.fn();
    const input = ui.Input({ label: "Name", required: true });
    const el = mount(ui.Wizard({ steps: [{ label: "A", content: input }, { label: "B", content: "done", validate: async () => true }], onFinish }));
    button(el, "Next").click();
    await flush();
    expect(el.getStep()).toBe(0);
    type(input.control, "x");
    button(el, "Next").click();
    await flush();
    expect(el.getStep()).toBe(1);
    button(el, "Finish").click();
    await flush();
    expect(onFinish).toHaveBeenCalledTimes(1);
  });
});

describe("data", () => {
  it("TreeView follows the tree keyboard pattern", () => {
    const onSelect = vi.fn();
    const el = mount(ui.TreeView({ label: "Files", items: [{ id: "src", label: "src", children: [{ id: "a", label: "a.js" }] }, { id: "readme", label: "readme" }], onSelect }));
    const item = (id) => el.querySelector(`[data-id=${id}]`);
    item("src").focus();
    key(item("src"), "ArrowRight");
    expect(item("src").getAttribute("aria-expanded")).toBe("true");
    key(item("src"), "ArrowRight");
    expect(document.activeElement).toBe(item("a"));
    key(item("a"), "Enter");
    expect([el.getSelected(), onSelect.mock.calls[0][0]]).toEqual(["a", "a"]);
    key(item("a"), "ArrowLeft");
    key(item("src"), "ArrowLeft");
    key(item("src"), "ArrowDown");
    expect(document.activeElement).toBe(item("readme"));
  });
  it("Timeline, Stat and Meter describe their state in text", () => {
    expect(mount(ui.Timeline({ items: [{ title: "Ordered", time: "2026-01-02", state: "current" }] })).querySelector("time").getAttribute("datetime")).toContain("2026-01-02");
    const stat = mount(ui.Stat({ label: "Errors", value: 3, delta: 2, goodWhen: "down" }));
    expect([stat.textContent.includes("Up "), stat.querySelector("[data-tone]").dataset.tone]).toEqual([true, "bad"]);
    const meter = mount(ui.Meter({ label: "Disk", value: 95, high: 90, formatValue: (v) => `${v}%` }));
    expect(meter.querySelector("[role=meter]").getAttribute("aria-valuetext")).toBe("95% (high)");
    meter.setValue(500);
    expect(meter.getValue()).toBe(100);
  });
  it("Table renders headers, custom cells and the empty state", () => {
    const el = mount(ui.Table({ caption: "People", columns: [{ key: "name", header: "Name" }, { key: "age", header: "Age", cell: (v) => `${v} y` }], rows: [{ name: "Ada", age: 36 }] }));
    expect([el.querySelector("tbody th").textContent, el.querySelector("tbody td").textContent]).toEqual(["Ada", "36 y"]);
    el.setRows([]);
    expect(el.textContent).toContain("No data.");
  });
  it("VirtualList renders only a window of rows", () => {
    const el = mount(ui.VirtualList({ label: "Rows", items: Array.from({ length: 1000 }, (_, i) => `row ${i}`), rowHeight: 20, height: 100 }));
    expect(el.querySelectorAll("[role=listitem]").length).toBeLessThan(20);
    el.scrollToIndex(500);
    expect([el.textContent.includes("row 500"), el.querySelector("[role=listitem]").getAttribute("aria-setsize")]).toEqual([true, "1000"]);
  });
  it("moveItem and SortableList keyboard reordering, with cancel", () => {
    expect(ui.moveItem([1, 2, 3], 0, 2)).toEqual([2, 3, 1]);
    const onReorder = vi.fn();
    const el = mount(ui.SortableList({ label: "Order", items: [{ id: "a", label: "A" }, { id: "b", label: "B" }], onReorder }));
    const handle = el.querySelector("button");
    handle.focus();
    key(handle, " ");
    key(handle, "ArrowDown");
    key(handle, "Escape");
    expect([el.getOrder(), onReorder.mock.calls.length]).toEqual([["a", "b"], 0]);
    key(handle, " ");
    key(handle, "ArrowDown");
    key(handle, " ");
    expect([el.getOrder(), onReorder.mock.calls[0][0]]).toEqual([["b", "a"], ["b", "a"]]);
  });
  it("Kanban moves cards and reports the move", () => {
    const onMove = vi.fn();
    const el = mount(ui.Kanban({ label: "Board", columns: [{ id: "todo", title: "To do", cards: [{ id: "1", title: "One" }] }, { id: "done", title: "Done", cards: [] }], onMove }));
    el.moveCard("1", "done");
    expect(el.getColumns()).toEqual([{ id: "todo", cards: [] }, { id: "done", cards: ["1"] }]);
    expect(onMove.mock.calls[0][0]).toEqual({ cardId: "1", from: "todo", to: "done", index: 0 });
    el.moveCard("1", "done", 0);
    expect(onMove).toHaveBeenCalledTimes(1);
  });
  it("Carousel buttons move and only the current slide is interactive", () => {
    const onChange = vi.fn();
    const el = mount(ui.Carousel({ label: "Photos", slides: ["a", "b"], onChange }));
    button(el, "Next slide").click();
    expect([el.getIndex(), onChange.mock.calls[0][0], el.querySelectorAll(".vui-carousel__slide")[0].inert]).toEqual([1, 1, true]);
    expect(button(el, "Next slide").disabled).toBe(true);
  });
  it("ChatThread sends trimmed text and renders it as text", () => {
    const onSend = vi.fn();
    const el = mount(ui.ChatThread({ label: "Chat", onSend }));
    const area = el.querySelector("textarea");
    area.value = "  <b>hi</b>  ";
    el.querySelector("form").dispatchEvent(new Event("submit", { cancelable: true }));
    expect([onSend.mock.calls[0][0], area.value]).toEqual(["<b>hi</b>", ""]);
    el.addMessage({ author: "Me", text: "<b>hi</b>", own: true });
    expect([el.querySelector("[role=log] b"), el.querySelector(".vui-chat__text").textContent]).toEqual([null, "<b>hi</b>"]);
  });
  it("JsonViewer is lazy, text-only and survives cycles", () => {
    const data = { s: "<i>", nested: { deep: { x: 1 } } };
    data.self = data;
    const el = mount(ui.JsonViewer({ data }));
    expect([el.querySelector("i"), el.textContent.includes("[circular]"), el.textContent.includes("x: ")]).toEqual([null, true, false]);
  });
  it("diffLines and DiffViewer", () => {
    expect(ui.diffLines("a\nb\nc", "a\nc\nd").map((l) => l.type)).toEqual(["same", "remove", "same", "add"]);
    expect(mount(ui.DiffViewer({ before: "a", after: "b" })).getStats()).toEqual({ added: 1, removed: 1 });
  });
});

describe("small displays and feedback", () => {
  it("Kbd, formatRelative, RelativeTime and Countdown", () => {
    expect(mount(ui.Kbd({ keys: ["Ctrl", "K"] })).querySelectorAll("kbd")).toHaveLength(2);
    const now = Date.UTC(2026, 0, 10);
    expect([ui.formatRelative(now - 180_000, now, "en"), ui.formatRelative(now + 86_400_000, now, "en"), ui.formatRelative(now - 3000, now, "en")]).toEqual(["3 minutes ago", "tomorrow", "now"]);
    vi.useFakeTimers();
    vi.setSystemTime(now);
    const time = mount(ui.RelativeTime({ date: now, locale: "en", interval: 1000 }));
    const onDone = vi.fn();
    const count = mount(ui.Countdown({ seconds: 2, onDone }));
    expect(count.textContent).toContain("00:00:02");
    vi.advanceTimersByTime(61_000);
    expect([time.textContent, count.getSecondsLeft(), onDone.mock.calls.length]).toEqual(["1 minute ago", 0, 1]);
  });
  it("Banner, ProgressRing and LoadingOverlay", () => {
    const onDismiss = vi.fn();
    const banner = mount(ui.Banner({ message: "Down tonight", onDismiss }));
    button(banner, "Dismiss").click();
    expect([banner.hidden, onDismiss.mock.calls.length]).toEqual([true, 1]);
    const ring = mount(ui.ProgressRing({ label: "Upload" }));
    expect(ring.hasAttribute("aria-valuenow")).toBe(false);
    ring.setValue(40);
    expect([ring.getAttribute("aria-valuenow"), ring.textContent]).toEqual(["40", "40%"]);
    const overlay = mount(ui.LoadingOverlay({ children: "x", active: true }));
    expect([overlay.content.inert, overlay.getAttribute("aria-busy")]).toEqual([true, "true"]);
    overlay.setActive(false);
    expect(overlay.isActive()).toBe(false);
  });
  it("HoverCard opens on focus and Escape closes it", () => {
    const link = document.createElement("a");
    link.href = "#x";
    link.textContent = "Ada";
    mount(ui.HoverCard({ trigger: link, content: "Profile" }));
    link.focus();
    const card = document.querySelector(".vui-hovercard");
    expect(card.hidden).toBe(false);
    key(document.body, "Escape");
    expect(card.hidden).toBe(true);
  });
  it("ConfirmPopover confirms or cancels once", async () => {
    const onConfirm = vi.fn();
    const onCancel = vi.fn();
    const trigger = ui.Button({ label: "Delete" });
    mount(ui.ConfirmPopover({ trigger, message: "Sure?", onConfirm, onCancel, confirmLabel: "Yes" }));
    trigger.click();
    button(document.body, "Yes").click();
    expect([onConfirm.mock.calls.length, onCancel.mock.calls.length]).toEqual([1, 0]);
    trigger.click();
    button(document.body, "Cancel").click();
    expect(onCancel).toHaveBeenCalledTimes(1);
  });
  it("Tour walks its steps, marks the target and reports completion", () => {
    const a = mount(document.createElement("button"));
    const onEnd = vi.fn();
    const tour = mount(ui.Tour({ steps: [{ target: a, title: "One", body: "b" }, { target: a, title: "Two", body: "b" }], onEnd }));
    tour.start();
    expect([tour.getStep(), a.hasAttribute("data-vui-tour-target")]).toEqual([0, true]);
    tour.next();
    tour.next();
    expect([onEnd.mock.calls[0][0], a.hasAttribute("data-vui-tour-target"), tour.getStep()]).toEqual([true, false, -1]);
  });
});

describe("layout", () => {
  it("AppShell toggles the sidebar and Escape closes it", () => {
    const el = mount(ui.AppShell({ sidebar: "nav", main: "content" }));
    const toggle = el.querySelector(".vui-shell__toggle");
    toggle.click();
    expect(toggle.getAttribute("aria-expanded")).toBe("true");
    key(el, "Escape");
    expect(toggle.getAttribute("aria-expanded")).toBe("false");
  });
  it("Masonry wraps each item", () => {
    const el = mount(ui.Masonry({ items: ["a", "b"] }));
    el.addItem("c");
    expect(el.querySelectorAll(".vui-masonry__item")).toHaveLength(3);
  });
});
