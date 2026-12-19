/* Everyday components (fix mission, phase 4). One describe per component: contract, accessibility, update and destroy. */
import { afterEach, describe, expect, it, vi } from "vitest";
import * as ui from "../src/index.js";

const mount = (el) => document.body.appendChild(el);
const lifecycle = (el, name) => {
  expect(el.dataset.vui ?? el.getAttribute("data-vui")).toBe(name);
  expect(typeof el.update).toBe("function");
  el.destroy();
  expect(el.isConnected).toBe(false);
  expect(() => el.destroy()).not.toThrow();
};
afterEach(() => { for (const el of document.querySelectorAll("[data-vui]")) el.destroy?.(); vi.useRealTimers(); document.body.replaceChildren(); localStorage.clear(); });

describe("VisuallyHidden", () => {
  it("is clipped but readable; focusable mode is flagged; update changes the text", () => {
    const vh = mount(ui.VisuallyHidden({ children: "Opens in a new tab" }));
    expect([vh.tagName, vh.textContent, vh.dataset.focusable]).toEqual(["SPAN", "Opens in a new tab", "false"]);
    vh.update({ children: "Changed", focusable: true });
    expect([vh.textContent, vh.dataset.focusable]).toEqual(["Changed", "true"]);
    lifecycle(vh, "visually-hidden");
  });
});

describe("Heading", () => {
  it("level picks the element and stays; size is visual only; the eyebrow is not part of the name", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const heading = mount(ui.Heading({ level: 3, children: "Billing", eyebrow: "Settings" }));
    expect([heading.tagName, heading.dataset.size, heading.getAttribute("aria-label"), heading.level]).toEqual(["H3", "lg", "Billing", 3]);
    heading.update({ size: "sm", level: 1, children: "Invoices", eyebrow: undefined });
    expect([heading.tagName, heading.dataset.size, heading.textContent, heading.hasAttribute("aria-label")]).toEqual(["H3", "sm", "Invoices", false]);
    expect(warn).toHaveBeenCalled();
    expect(ui.Heading({ level: 9 }).tagName).toBe("H6");
    lifecycle(heading, "heading");
  });
});

describe("Text", () => {
  it("renders the element, size, tone and clamp", () => {
    const text = mount(ui.Text({ as: "span", tone: "muted", size: "sm", lines: 2, children: ["a ", "b"] }));
    expect([text.tagName, text.dataset.tone, text.dataset.size, text.hasAttribute("data-clamp"), text.style.getPropertyValue("--vui-clamp-lines"), text.textContent])
      .toEqual(["SPAN", "muted", "sm", true, "2", "a b"]);
    text.update({ lines: 0, tone: "danger" });
    expect([text.hasAttribute("data-clamp"), text.dataset.tone]).toEqual([false, "danger"]);
    lifecycle(text, "text");
  });
});

describe("Link", () => {
  it("links safe addresses only; external opens a new tab and says so; current marks the page", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const onClick = vi.fn((e) => e.preventDefault());
    const link = mount(ui.Link({ href: "https://example.com/docs", children: "Docs", external: true, onClick }));
    expect([link.getAttribute("href"), link.target, link.rel]).toEqual(["https://example.com/docs", "_blank", "noopener noreferrer"]);
    expect(link.textContent).toContain("opens in a new tab");
    link.click();
    expect(onClick).toHaveBeenCalledTimes(1);
    link.update({ href: "javascript:alert(1)", external: false, current: true });
    expect([link.hasAttribute("href"), link.hasAttribute("target"), link.getAttribute("aria-current")]).toEqual([false, false, "page"]);
    expect(warn).toHaveBeenCalled();
    lifecycle(link, "link");
  });
});

describe("Blockquote", () => {
  it("puts the attribution in a figcaption and cites only safe addresses", () => {
    const quote = mount(ui.Blockquote({ children: "Ship it.", author: "Ana", source: "Notes", href: "https://example.com/n" }));
    expect([quote.tagName, quote.querySelector("blockquote").getAttribute("cite"), quote.querySelector("figcaption").textContent, quote.querySelector("cite a").getAttribute("href")])
      .toEqual(["FIGURE", "https://example.com/n", "Ana, Notes", "https://example.com/n"]);
    quote.update({ href: "javascript:x", author: undefined });
    expect([quote.querySelector("blockquote").hasAttribute("cite"), quote.querySelector("cite a"), quote.querySelector("figcaption").textContent]).toEqual([false, null, "Notes"]);
    lifecycle(quote, "blockquote");
  });
});

describe("Figure", () => {
  it("loads safe images with their alt and caption; an unsafe source shows a named placeholder", () => {
    const figure = mount(ui.Figure({ src: "/a.png", alt: "Chart", caption: "Q1", width: 40, height: 20 }));
    const img = figure.querySelector("img");
    expect([img.getAttribute("src"), img.alt, img.getAttribute("width"), figure.querySelector("figcaption").textContent]).toEqual(["/a.png", "Chart", "40", "Q1"]);
    figure.update({ src: "javascript:alert(1)" });
    expect([figure.querySelector("img"), figure.querySelector("[role=img]").getAttribute("aria-label")]).toEqual([null, "Chart"]);
    lifecycle(figure, "figure");
  });
});

describe("Truncate", () => {
  it("controls its text with an aria-expanded button that shows only on overflow", async () => {
    const onToggle = vi.fn();
    const t = mount(ui.Truncate({ text: "long ".repeat(50), lines: 2, onToggle }));
    const body = t.querySelector(".vui-truncate__text");
    const button = t.querySelector("button");
    expect(button.getAttribute("aria-controls")).toBe(body.id);
    Object.defineProperty(body, "scrollHeight", { configurable: true, value: 100 });
    Object.defineProperty(body, "clientHeight", { configurable: true, value: 40 });
    t.measure();
    expect(button.hidden).toBe(false);
    button.click();
    expect([t.isOpen(), button.getAttribute("aria-expanded"), button.textContent, onToggle.mock.calls[0][0]]).toEqual([true, "true", "Show less", true]);
    t.update({ expandable: false });
    t.setOpen(false);
    expect([button.hidden, t.title.length > 10]).toEqual([true, true]);
    lifecycle(t, "truncate");
  });
});

describe("Mark", () => {
  it("is a mark with an optional spoken label", () => {
    const mark = mount(ui.Mark({ children: "3 days", label: "Changed:", tone: "warning" }));
    expect([mark.tagName, mark.dataset.tone, mark.textContent]).toEqual(["MARK", "warning", "Changed: 3 days"]);
    mark.update({ label: undefined });
    expect(mark.textContent).toBe("3 days");
    lifecycle(mark, "mark");
  });
});

describe("Spacer", () => {
  it("is hidden empty space that can grow", () => {
    const spacer = mount(ui.Spacer({ size: 4 }));
    expect([spacer.getAttribute("aria-hidden"), spacer.style.getPropertyValue("--vui-spacer-size"), spacer.dataset.grow]).toEqual(["true", "1rem", "false"]);
    spacer.update({ grow: true, size: "2px" });
    expect([spacer.dataset.grow, spacer.style.getPropertyValue("--vui-spacer-size")]).toEqual(["true", "2px"]);
    lifecycle(spacer, "spacer");
  });
});

describe("Center", () => {
  it("centres children and can be inline", () => {
    const center = mount(ui.Center({ children: ["a", "b"], minHeight: "5rem" }));
    expect([center.textContent, center.style.minBlockSize, center.dataset.axis]).toEqual(["ab", "5rem", "both"]);
    center.update({ inline: true, axis: "block" });
    expect([center.dataset.inline, center.dataset.axis]).toEqual(["true", "block"]);
    lifecycle(center, "center");
  });
});

describe("Wrap", () => {
  it("hides items past the line limit behind a +N button that shows them", async () => {
    const onToggle = vi.fn();
    const items = Array.from({ length: 6 }, (_, i) => Object.assign(document.createElement("span"), { textContent: `t${i}` }));
    // jsdom has no layout: put items 0-2 on line one and 3-5 on line two
    const at = (top) => () => ({ top, bottom: top + 20, left: 0, right: 0, width: 0, height: 20 });
    items.forEach((item, i) => { item.getBoundingClientRect = at(i < 3 ? 0 : 30); });
    const wrap = mount(ui.Wrap({ children: items, label: "Labels", onToggle }));
    const more = wrap.querySelector(".vui-wrap__more");
    more.getBoundingClientRect = at(0);
    wrap.layout();
    expect([wrap.hiddenCount(), more.hidden, more.textContent, more.getAttribute("aria-expanded")]).toEqual([3, false, "+3 more", "false"]);
    expect(wrap.querySelector("[role=group]").getAttribute("aria-label")).toBe("Labels");
    more.click();
    expect([wrap.hiddenCount(), more.textContent, more.getAttribute("aria-expanded"), onToggle.mock.calls[0][0]]).toEqual([0, "Show less", "true", true]);
    lifecycle(wrap, "wrap");
  });
});

describe("Sticky", () => {
  it("wraps without a box, places a sentinel on the sticking side and reports stuck", () => {
    let callback;
    const observe = vi.fn();
    const disconnect = vi.fn();
    globalThis.IntersectionObserver = class { constructor(cb) { callback = cb; } observe(t) { observe(t); } disconnect() { disconnect(); } };
    const onStuck = vi.fn();
    const sticky = mount(ui.Sticky({ top: "8px", label: "Bar", onStuck, children: "Title" }));
    expect([sticky.className, sticky.firstChild.className, sticky.box.dataset.edge, sticky.box.getAttribute("aria-label")]).toEqual(["vui-contents", "vui-sticky__sentinel", "top", "Bar"]);
    sticky.box.getBoundingClientRect = () => ({ top: 8, bottom: 40 });
    callback([{ isIntersecting: false, boundingClientRect: { top: -50 } }]);
    expect([sticky.isStuck(), sticky.box.hasAttribute("data-stuck"), onStuck.mock.calls.at(-1)[0]]).toEqual([true, true, true]);
    callback([{ isIntersecting: true, boundingClientRect: { top: 0 } }]);
    expect([sticky.isStuck(), onStuck.mock.calls.at(-1)[0]]).toEqual([false, false]);
    sticky.update({ top: undefined, bottom: "0px" });
    expect([sticky.box.dataset.edge, sticky.lastChild.className]).toEqual(["bottom", "vui-sticky__sentinel"]);
    lifecycle(sticky, "sticky");
    expect(disconnect).toHaveBeenCalled();
    delete globalThis.IntersectionObserver;
  });
});

describe("ScrollShadow", () => {
  it("is a named focusable region whose edges follow the scroll position", () => {
    const shadow = mount(ui.ScrollShadow({ label: "Log", maxHeight: "5rem", children: "x" }));
    const view = shadow.viewport;
    expect([view.getAttribute("role"), view.getAttribute("aria-label"), view.tabIndex, view.style.maxBlockSize]).toEqual(["region", "Log", 0, "5rem"]);
    Object.defineProperties(view, { scrollHeight: { configurable: true, value: 300 }, clientHeight: { configurable: true, value: 100 } });
    view.scrollTop = 0;
    shadow.refresh();
    expect([shadow.hasAttribute("data-start"), shadow.hasAttribute("data-end")]).toEqual([false, true]);
    view.scrollTop = 200;
    view.dispatchEvent(new Event("scroll"));
    expect([shadow.hasAttribute("data-start"), shadow.hasAttribute("data-end")]).toEqual([true, false]);
    shadow.update({ orientation: "horizontal" });
    expect(shadow.dataset.orientation).toBe("horizontal");
    lifecycle(shadow, "scroll-shadow");
  });
});

describe("Bleed", () => {
  it("sets how far it reaches", () => {
    const bleed = mount(ui.Bleed({ inline: "2rem", children: "wide" }));
    expect([bleed.style.getPropertyValue("--vui-bleed"), bleed.dataset.full]).toEqual(["2rem", "false"]);
    bleed.update({ full: true });
    expect(bleed.dataset.full).toBe("true");
    lifecycle(bleed, "bleed");
  });
});

describe("FooterBar", () => {
  it("is a named region with start and end slots", () => {
    const bar = mount(ui.FooterBar({ label: "Form actions", start: "Saved", end: ui.Button({ label: "Publish" }) }));
    expect([bar.getAttribute("role"), bar.getAttribute("aria-label"), bar.querySelector(".vui-footer-bar__start").textContent, bar.querySelector(".vui-footer-bar__end button").textContent])
      .toEqual(["region", "Form actions", "Saved", "Publish"]);
    bar.update({ sticky: false, start: "Unsaved" });
    expect([bar.dataset.sticky, bar.querySelector(".vui-footer-bar__start").textContent]).toEqual(["false", "Unsaved"]);
    lifecycle(bar, "footer-bar");
  });
});

describe("Navbar", () => {
  it("is a named nav landmark; the current link is marked; folded links open and close from Menu", () => {
    const onNavigate = vi.fn((item, e) => e.preventDefault());
    const nav = mount(ui.Navbar({ label: "Main", brand: "Acme", brandHref: "/", items: [{ label: "Product", href: "/p", current: true }, { label: "Bad", href: "javascript:x" }], onNavigate }));
    expect([nav.tagName, nav.getAttribute("aria-label"), nav.querySelector("[aria-current=page]").textContent, nav.querySelectorAll("a[href]").length]).toEqual(["NAV", "Main", "Product", 2]);
    const list = nav.querySelector(".vui-navbar__links");
    Object.defineProperty(list, "scrollWidth", { configurable: true, value: 900 });
    Object.defineProperty(nav, "clientWidth", { configurable: true, value: 300 });
    nav.fit();
    const toggle = nav.querySelector(".vui-navbar__toggle");
    expect([nav.isCollapsed(), toggle.hidden, toggle.getAttribute("aria-controls")]).toEqual([true, false, list.id]);
    toggle.click();
    expect([nav.isOpen(), toggle.getAttribute("aria-expanded")]).toEqual([true, "true"]);
    nav.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    expect([nav.isOpen(), document.activeElement]).toEqual([false, toggle]);
    nav.setCurrent("/p2");
    expect(nav.querySelector("[aria-current]")).toBeNull();
    nav.querySelector("a.vui-navbar__link").click();
    expect(onNavigate).toHaveBeenCalled();
    lifecycle(nav, "navbar");
  });
});

describe("AppBar", () => {
  it("shows the title, a named navigation button and moves actions that do not fit into a menu", () => {
    const onNavigation = vi.fn();
    const select = vi.fn();
    const bar = mount(ui.AppBar({ title: "Inbox", onNavigation, navigationOpen: false, navigationControls: "drawer", actions: ["Search", "Filter", "Refresh"].map((label) => ({ label, icon: "search", onSelect: select })) }));
    const nav = bar.querySelector(".vui-app-bar__nav button");
    expect([bar.querySelector(".vui-app-bar__title").textContent, nav.getAttribute("aria-label"), nav.getAttribute("aria-expanded"), nav.getAttribute("aria-controls")]).toEqual(["Inbox", "Open navigation", "false", "drawer"]);
    nav.click();
    expect(onNavigation).toHaveBeenCalled();
    expect(bar.visibleActions()).toBe(3);
    bar.querySelector(".vui-app-bar__actions button").click();
    expect(select).toHaveBeenCalledTimes(1);
    const actions = bar.querySelector(".vui-app-bar__actions");
    let width = 500;
    Object.defineProperty(actions, "scrollWidth", { configurable: true, get: () => width });
    Object.defineProperty(bar, "clientWidth", { configurable: true, value: 300 });
    const fit = () => { width = 500; bar.fit(); };
    // every rebuild shrinks the row by 120px
    const original = actions.replaceChildren.bind(actions);
    actions.replaceChildren = (...kids) => { width = kids.length * 120; original(...kids); };
    fit();
    expect(bar.visibleActions()).toBeLessThan(3);
    expect(bar.querySelector("[data-vui=dropdown-menu] button, .vui-anchor button").getAttribute("aria-label")).toBe("More actions");
    bar.update({ navigationOpen: true });
    expect(bar.querySelector(".vui-app-bar__nav button").getAttribute("aria-expanded")).toBe("true");
    lifecycle(bar, "app-bar");
  });
});

describe("Note", () => {
  it("is a note named by its title, not a live region", () => {
    const note = mount(ui.Note({ title: "Good to know", tone: "tip", children: "Invites expire." }));
    const title = note.querySelector(".vui-note__title");
    expect([note.getAttribute("role"), note.getAttribute("aria-labelledby"), note.hasAttribute("aria-live"), note.dataset.tone]).toEqual(["note", title.id, false, "tip"]);
    note.update({ title: undefined, icon: false });
    expect([note.hasAttribute("aria-labelledby"), note.querySelector("svg")]).toEqual([false, null]);
    lifecycle(note, "note");
  });
});

describe("InlineMessage", () => {
  it("announces when live (status, or alert for errors) and hides when empty", () => {
    const message = mount(ui.InlineMessage({ tone: "success", children: "Saved", live: true }));
    expect([message.getAttribute("role"), message.textContent, message.hidden]).toEqual(["status", "Saved", false]);
    message.set("Could not connect", "error");
    expect([message.getAttribute("role"), message.dataset.tone, message.textContent]).toEqual(["alert", "error", "Could not connect"]);
    message.clear();
    expect(message.hidden).toBe(true);
    message.update({ live: false, children: "x" });
    expect(message.hasAttribute("role")).toBe(false);
    lifecycle(message, "inline-message");
  });
});

describe("FileButton", () => {
  it("opens the chooser from a real button and checks type and size of what comes back", () => {
    const onSelect = vi.fn();
    const fb = mount(ui.FileButton({ label: "Import CSV", accept: ".csv,text/csv", maxSize: 10, onSelect }));
    const click = vi.spyOn(fb.input, "click").mockImplementation(() => {});
    fb.querySelector("button").click();
    expect(click).toHaveBeenCalled();
    expect([fb.input.accept, fb.input.getAttribute("aria-hidden"), fb.input.tabIndex]).toEqual([".csv,text/csv", "true", -1]);
    const ok = new File(["a,b"], "a.csv", { type: "text/csv" });
    const big = new File(["x".repeat(40)], "b.csv", { type: "text/csv" });
    const wrong = new File(["x"], "c.png", { type: "image/png" });
    const result = fb.take([ok, big, wrong]);
    expect([result.accepted.map((f) => f.name), result.rejected.map((r) => r.file.name)]).toEqual([["a.csv"], ["b.csv", "c.png"]]);
    expect(result.rejected[1].reason).toContain("not an accepted file type");
    expect([fb.getFiles().length, onSelect.mock.calls[0][0][0].name]).toEqual([1, "a.csv"]);
    fb.update({ multiple: true, accept: "image/*" });
    expect([fb.input.multiple, fb.take([wrong]).accepted.length]).toEqual([true, 1]);
    lifecycle(fb, "file-button");
  });
});

describe("ActionBar", () => {
  it("is a toolbar with one tab stop and arrow keys between actions", () => {
    const share = vi.fn();
    const bar = mount(ui.ActionBar({ label: "Document", actions: [{ label: "Share", icon: "send", onSelect: share }, { label: "Copy", onSelect: () => {} }, { label: "Delete", onSelect: () => {} }] }));
    const buttons = [...bar.querySelectorAll("button")];
    expect([bar.getAttribute("role"), bar.getAttribute("aria-label"), buttons.map((b) => b.tabIndex)]).toEqual(["toolbar", "Document", [0, -1, -1]]);
    buttons[0].focus();
    bar.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }));
    expect([document.activeElement, buttons.map((b) => b.tabIndex)]).toEqual([buttons[1], [-1, 0, -1]]);
    buttons[1].dispatchEvent(new KeyboardEvent("keydown", { key: "End", bubbles: true }));
    expect(document.activeElement).toBe(buttons[2]);
    buttons[0].click();
    expect(share).toHaveBeenCalled();
    lifecycle(bar, "action-bar");
  });
});

describe("Presence", () => {
  it("names the current status and changes it from radio items", () => {
    const onChange = vi.fn();
    const presence = mount(ui.Presence({ defaultValue: "online", onChange }));
    expect([presence.getValue(), presence.trigger.getAttribute("aria-label"), presence.dataset.status]).toEqual(["online", "Status: Online", "online"]);
    presence.trigger.click();
    const items = [...document.querySelectorAll("[role=menuitemradio]")];
    expect(items.map((i) => [i.textContent.trim(), i.getAttribute("aria-checked")])[0]).toEqual(["Online", "true"]);
    items.find((i) => i.textContent.includes("Do not disturb")).click();
    expect([presence.getValue(), onChange.mock.calls[0][0], presence.trigger.getAttribute("aria-label")]).toEqual(["busy", "busy", "Status: Do not disturb"]);
    presence.setValue("nonsense");
    expect(presence.getValue()).toBe("busy");
    lifecycle(presence, "presence");
  });
});

describe("AvatarBadge", () => {
  it("folds the status or count into the avatar's name", () => {
    const badge = mount(ui.AvatarBadge({ name: "Ana Ortiz", status: "online" }));
    expect([badge.getAttribute("role"), badge.getAttribute("aria-label"), badge.querySelector("[data-status]").dataset.status]).toEqual(["img", "Ana Ortiz, Online", "online"]);
    badge.update({ count: 120, max: 99 });
    expect([badge.getAttribute("aria-label"), badge.querySelector(".vui-avatar-badge__count").textContent]).toEqual(["Ana Ortiz, 120 unread", "99+"]);
    expect(badge.querySelector(".vui-avatar").getAttribute("aria-hidden")).toBe("true");
    lifecycle(badge, "avatar-badge");
  });
});

describe("UserCard", () => {
  it("is an article with a heading, a mailto link and separate actions", () => {
    const card = mount(ui.UserCard({ name: "Ana Ortiz", title: "Design lead", email: "ana@example.com", href: "/u/ana", headingLevel: 4, actions: ui.Button({ label: "Message" }) }));
    expect([card.tagName, card.getAttribute("aria-label"), card.querySelector("h4 a").getAttribute("href"), card.querySelector("a[href^='mailto:']").getAttribute("href")])
      .toEqual(["ARTICLE", "Ana Ortiz", "/u/ana", "mailto:ana@example.com"]);
    expect(card.querySelector("h4 a button")).toBeNull();
    card.update({ href: "javascript:x" });
    expect(card.querySelector("h4 a")).toBeNull();
    lifecycle(card, "user-card");
  });
});

describe("MemberRow", () => {
  it("names its select and remove button after the person; your own row cannot remove itself", () => {
    const onRoleChange = vi.fn();
    const onRemove = vi.fn();
    const roles = [{ value: "admin", label: "Admin" }, { value: "member", label: "Member" }];
    const row = mount(ui.MemberRow({ name: "Ana Ortiz", email: "ana@example.com", role: "admin", roles, onRoleChange, onRemove }));
    const select = row.querySelector("select");
    expect([row.getAttribute("aria-label"), row.querySelector("label").textContent, select.value, row.querySelector("button").getAttribute("aria-label")]).toEqual(["Ana Ortiz", "Role for Ana Ortiz", "admin", "Remove Ana Ortiz"]);
    select.value = "member";
    select.dispatchEvent(new Event("change", { bubbles: true }));
    row.querySelector("button").click();
    expect([onRoleChange.mock.calls[0][0], row.getRole()]).toEqual(["member", "member"]);
    expect(onRemove).toHaveBeenCalled();
    row.update({ you: true });
    expect([row.querySelector("button").disabled, row.textContent.includes("(you)")]).toEqual([true, true]);
    lifecycle(row, "member-row");
  });
});

describe("InviteForm", () => {
  it("refuses bad, duplicate and existing addresses, sends the rest and reports", async () => {
    const onInvite = vi.fn(() => Promise.resolve());
    const form = mount(ui.InviteForm({ roles: [{ value: "member", label: "Member" }, { value: "admin", label: "Admin" }], existing: ["ana@example.com"], onInvite }));
    const input = form.querySelector("input:not([type=hidden])");
    const add = (text) => { input.value = text; input.dispatchEvent(new Event("input", { bubbles: true })); input.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true })); };
    add("not-an-email");
    add("ana@example.com");
    add("ben@example.com");
    add("BEN@example.com");
    expect(form.getValue().emails).toEqual(["ben@example.com"]);
    expect(await form.submit()).toBe(true);
    expect(onInvite).toHaveBeenCalledWith(["ben@example.com"], "member");
    expect([form.getValue().emails, form.querySelector("[role=status]").textContent]).toEqual([[], "Invited ben@example.com."]);
    expect(await form.submit()).toBe(false);
    form.update({ onInvite: () => Promise.reject(new Error("Server busy")) });
    add("cy@example.com");
    expect(await form.submit()).toBe(false);
    expect([form.querySelector("[role=status]").textContent, form.getValue().emails]).toEqual(["Server busy", ["cy@example.com"]]);
    lifecycle(form, "invite-form");
  });
});

describe("TimezoneSelect", () => {
  it("labels zones with their UTC offset, sorts by offset and keeps the IANA name as the value", () => {
    const tz = mount(ui.TimezoneSelect({ zones: ["Asia/Tokyo", "UTC", "America/New_York"], defaultValue: "UTC", date: new Date("2026-01-15T12:00:00Z") }));
    expect(tz.getValue()).toBe("UTC");
    expect([tz.offsetOf("Asia/Tokyo"), tz.offsetOf("America/New_York")]).toEqual([540, -300]);
    tz.setValue("Asia/Tokyo");
    expect(tz.getValue()).toBe("Asia/Tokyo");
    expect(tz.querySelector("input").value).toBe("UTC+09:00 Tokyo, Asia");
    lifecycle(tz, "timezone-select");
  });
});

const type = (input, text) => { input.value = text; input.dispatchEvent(new Event("input", { bubbles: true })); };

describe("Form", () => {
  it("refuses an invalid submit with a count and focus, submits values by name, and tracks changes", async () => {
    const onSubmit = vi.fn(() => Promise.resolve());
    const onInvalid = vi.fn();
    const name = ui.Input({ label: "Name", name: "name", required: true });
    const email = ui.EmailInput({ label: "Email", name: "email", required: true });
    const form = mount(ui.Form({ label: "Profile", children: [name, email], onSubmit, onInvalid }));
    expect(await form.submit()).toBe(false);
    expect([form.querySelector("[role=status]").textContent, document.activeElement, onInvalid.mock.calls[0][0].length]).toEqual(["2 fields need your attention.", name.control, 2]);
    expect(form.isDirty()).toBe(false);
    type(name.control, "Ada");
    type(email.control, "ada@example.com");
    expect(form.isDirty()).toBe(true);
    expect(await form.submit()).toBe(true);
    expect(onSubmit).toHaveBeenCalledWith({ name: "Ada", email: "ada@example.com" });
    expect([form.isDirty(), form.querySelector("[role=status]").textContent, form.getAttribute("aria-busy")]).toEqual([false, "Saved.", "false"]);
    form.update({ onSubmit: () => Promise.reject(new Error("Server down")), children: [name, email] });
    expect(await form.submit()).toBe(false);
    expect(form.querySelector("[role=status]").textContent).toBe("Server down");
    lifecycle(form, "form");
  });
});

describe("SwitchGroup", () => {
  it("is a fieldset of switches whose value lists what is on, with a minimum", () => {
    const onChange = vi.fn();
    const group = mount(ui.SwitchGroup({ label: "Email me", min: 1, items: [{ value: "a", label: "A" }, { value: "b", label: "B", description: "Bee" }], defaultValue: ["a"], onChange }));
    const switches = [...group.querySelectorAll("[role=switch]")];
    expect([group.tagName, group.querySelector("legend").textContent, switches.map((s) => s.checked)]).toEqual(["FIELDSET", "Email me", [true, false]]);
    switches[1].click();
    expect([group.getValue(), onChange.mock.calls[0][0]]).toEqual([["a", "b"], ["a", "b"]]);
    switches[0].click();
    switches[1].click();
    expect([group.getValue(), group.validate(), group.querySelector(":scope > .vui-field__error").textContent]).toEqual([[], false, "Turn on at least 1."]);
    group.setValue(["b"]);
    expect(switches.map((s) => s.checked)).toEqual([false, true]);
    lifecycle(group, "switch-group");
  });
});

describe("CheckboxCard", () => {
  it("is a native checkbox labelled by the whole card", () => {
    const onChange = vi.fn();
    const card = mount(ui.CheckboxCard({ label: "Priority support", description: "4 hours", meta: "+ €9", required: true, onChange }));
    const input = card.querySelector("input[type=checkbox]");
    expect([card.querySelector("label").getAttribute("for"), input.id, input.getAttribute("aria-describedby").includes(card.querySelector(".vui-check-card__desc").id)]).toEqual([input.id, input.id, true]);
    expect(card.validate()).toBe(false);
    card.querySelector(".vui-check-card__title").click();
    expect([input.checked, card.getValue(), card.dataset.checked, onChange.mock.calls[0][0], card.validate()]).toEqual([true, true, "true", true, true]);
    card.update({ disabled: true });
    expect(input.disabled).toBe(true);
    lifecycle(card, "checkbox-card");
  });
});

describe("ToggleGroup", () => {
  it("single: one pressed, pressing again releases; multiple: any; arrow keys rove", () => {
    const single = mount(ui.ToggleGroup({ label: "Align", defaultValue: "start", items: [{ value: "start", label: "Start" }, { value: "center", label: "Center" }, { value: "end", label: "End", disabled: true }] }));
    const [a, b, c] = single.querySelectorAll("button");
    expect([single.getAttribute("role"), single.getAttribute("aria-label"), a.getAttribute("aria-pressed"), [a.tabIndex, b.tabIndex]]).toEqual(["group", "Align", "true", [0, -1]]);
    b.click();
    expect([single.getValue(), a.getAttribute("aria-pressed"), b.getAttribute("aria-pressed")]).toEqual(["center", "false", "true"]);
    b.click();
    expect(single.getValue()).toBe(null);
    b.focus();
    single.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }));
    expect(document.activeElement).toBe(a);
    expect(c.disabled).toBe(true);
    const multi = mount(ui.ToggleGroup({ label: "Show", type: "multiple", items: [{ value: "x", label: "X" }, { value: "y", label: "Y" }], required: true }));
    multi.querySelectorAll("button").forEach((btn) => btn.click());
    expect(multi.getValue()).toEqual(["x", "y"]);
    lifecycle(single, "toggle-group");
  });
});

describe("IBANInput", () => {
  it("groups in fours, names the country and checks the checksum", () => {
    expect([ui.IBANInput, typeof ui.IBANInput]).toBeTruthy();
    const iban = mount(ui.IBANInput({ label: "IBAN" }));
    const input = iban.querySelector("input");
    type(input, "de89370400440532013000");
    expect([input.value, iban.getValue(), iban.getElectronic(), iban.validate()]).toEqual(["DE89 3704 0044 0532 0130 00", "DE89 3704 0044 0532 0130 00", "DE89370400440532013000", true]);
    expect(iban.querySelector(".vui-field__desc").textContent).toContain("Germany");
    type(input, "DE88370400440532013000");
    expect([iban.validate(), iban.querySelector(".vui-field__error").textContent]).toEqual([false, "This IBAN has a typo: the check digits do not match."]);
    type(input, "DE8937040044");
    expect(iban.validate()).toBe(false);
    iban.update({ countries: ["AT"] });
    type(input, "DE89370400440532013000");
    expect([iban.validate(), iban.querySelector(".vui-field__error").textContent]).toEqual([false, "IBANs from Germany are not accepted here."]);
    lifecycle(iban, "iban-input");
  });
});

describe("PostalCodeInput", () => {
  it("formats and checks by country, and re-formats when the country changes", () => {
    const postal = mount(ui.PostalCodeInput({ country: "GB" }));
    const input = postal.querySelector("input");
    expect([input.placeholder, input.autocomplete]).toEqual(["SW1A 1AA", "postal-code"]);
    type(input, "sw1a1aa");
    expect([input.value, postal.validate()]).toEqual(["SW1A 1AA", true]);
    type(input, "12");
    expect([postal.validate(), postal.querySelector(".vui-field__error").textContent]).toEqual([false, "Use the format SW1A 1AA."]);
    postal.update({ country: "US" });
    type(input, "941031234");
    expect([input.value, postal.validate(), postal.getCountry()]).toEqual(["94103-1234", true, "US"]);
    lifecycle(postal, "postal-code-input");
  });
});

describe("SlugInput", () => {
  it("follows its source until edited, cleans typing, and can follow again", () => {
    const title = ui.Input({ label: "Title" });
    mount(title);
    const slug = mount(ui.SlugInput({ label: "URL", prefix: "acme.com/", source: title }));
    type(title.control, "Café Crème — Menu 2026!");
    expect([slug.getValue(), slug.isFollowing(), slug.querySelector(".vui-formatted__prefix").textContent]).toEqual(["cafe-creme-menu-2026", true, "acme.com/"]);
    const input = slug.querySelector("input");
    type(input, "My  Own Slug");
    expect([slug.getValue(), slug.isFollowing()]).toEqual(["my-own-slug", false]);
    type(title.control, "Other");
    expect(slug.getValue()).toBe("my-own-slug");
    const follow = slug.querySelector(".vui-slug__follow");
    expect(follow.hidden).toBe(false);
    follow.click();
    expect([slug.getValue(), slug.isFollowing(), follow.hidden]).toEqual(["other", true, true]);
    lifecycle(slug, "slug-input");
  });
});

describe("UsernameInput", () => {
  it("checks availability after a pause, keeps only the newest answer and refuses a taken name", async () => {
    vi.useFakeTimers();
    const check = vi.fn((name) => Promise.resolve(name !== "ada"));
    const user = mount(ui.UsernameInput({ check, delay: 100 }));
    const input = user.querySelector("input");
    const status = user.querySelector("[role=status]");
    type(input, "ad");
    expect(user.validate()).toBe(false);
    type(input, "ada");
    expect([user.getStatus(), status.textContent]).toEqual(["checking", "Checking…"]);
    type(input, "adam");
    await vi.advanceTimersByTimeAsync(150);
    expect(check).toHaveBeenCalledTimes(1);
    expect([check.mock.calls[0][0], user.getStatus(), status.textContent, user.validate()]).toEqual(["adam", "available", "adam is available", true]);
    type(input, "ada");
    await vi.advanceTimersByTimeAsync(150);
    expect([user.getStatus(), user.validate(), user.querySelector(".vui-field__error").textContent]).toEqual(["taken", false, "ada is taken"]);
    lifecycle(user, "username-input");
  });
});

describe("ConfirmField", () => {
  it("unlocks the destructive button only for the exact phrase", async () => {
    const onConfirm = vi.fn();
    const field = mount(ui.ConfirmField({ phrase: "delete acme", actionLabel: "Delete project", onConfirm }));
    const button = field.querySelector("button");
    expect([field.querySelector("label").textContent, button.disabled]).toEqual(["Type delete acme to confirm", true]);
    type(field.querySelector("input"), "Delete acme");
    expect(button.disabled).toBe(true);
    type(field.querySelector("input"), "delete acme");
    expect([button.disabled, field.isConfirmed()]).toEqual([false, true]);
    button.click();
    await Promise.resolve();
    expect(onConfirm).toHaveBeenCalledTimes(1);
    field.update({ ignoreCase: true });
    type(field.querySelector("input"), "DELETE ACME");
    expect(field.isConfirmed()).toBe(true);
    lifecycle(field, "confirm-field");
  });
});

describe("CountrySelect", () => {
  it("names countries in the locale, lists priority first and keeps the code", () => {
    const select = mount(ui.CountrySelect({ priority: ["DE"], countries: ["FR", "DE", "AT"], locale: "en", defaultValue: "AT" }));
    expect([select.getValue(), select.querySelector("input").value, select.nameOf("DE")]).toEqual(["AT", "Austria", "Germany"]);
    select.querySelector("input").click?.();
    select.setValue("FR");
    expect(select.getValue()).toBe("FR");
    lifecycle(select, "country-select");
  });
});

describe("AddressFields", () => {
  it("orders the fields by country, adds a region only where used, and returns the address", () => {
    const onChange = vi.fn();
    const address = mount(ui.AddressFields({ legend: "Shipping", defaultValue: { country: "DE" }, onChange }));
    expect([address.tagName, address.querySelector("legend").textContent, address.order()]).toEqual(["FIELDSET", "Shipping", ["country", "line1", "line2", "postal", "city"]]);
    const line1 = address.querySelector("[data-part=line1] input");
    expect(line1.autocomplete).toBe("address-line1");
    type(line1, "Hauptstraße 1");
    expect(onChange.mock.calls.at(-1)[0].line1).toBe("Hauptstraße 1");
    address.setValue({ country: "US" });
    expect(address.order()).toEqual(["country", "line1", "line2", "city", "region", "postal"]);
    expect(address.querySelector("[data-part=region] label").textContent).toContain("State");
    expect(address.getValue()).toMatchObject({ line1: "Hauptstraße 1", country: "US" });
    expect(address.validate()).toBe(true);
    lifecycle(address, "address-fields");
  });
});

const TREE = [{ value: "eng", label: "Engineering", children: [{ value: "web", label: "Web" }, { value: "infra", label: "Infrastructure", children: [{ value: "db", label: "Databases" }] }] }, { value: "sales", label: "Sales" }];
const key = (el, k, opts = {}) => el.dispatchEvent(new KeyboardEvent("keydown", { key: k, bubbles: true, cancelable: true, ...opts }));

describe("TreeSelect", () => {
  it("opens a tree, moves with arrows, opens branches, chooses and closes", () => {
    const onChange = vi.fn();
    const select = mount(ui.TreeSelect({ label: "Team", options: TREE, onChange }));
    const trigger = select.querySelector("[role=combobox]");
    expect([trigger.getAttribute("aria-haspopup"), trigger.getAttribute("aria-expanded")]).toEqual(["tree", "false"]);
    trigger.click();
    const tree = document.querySelector("[role=tree]");
    expect([trigger.getAttribute("aria-expanded"), document.activeElement.dataset.value]).toEqual(["true", "eng"]);
    key(document.activeElement, "ArrowRight");
    expect(document.querySelector("[data-value=eng]").getAttribute("aria-expanded")).toBe("true");
    key(document.activeElement, "ArrowDown");
    expect([document.activeElement.dataset.value, document.activeElement.getAttribute("aria-level")]).toEqual(["web", "2"]);
    const ev = new MouseEvent("contextmenu", { bubbles: true, cancelable: true });
    document.activeElement.dispatchEvent(ev);
    expect(ev.defaultPrevented).toBe(true);
    key(document.activeElement, "Enter");
    expect([select.getValue(), onChange.mock.calls[0][0], trigger.textContent, select.isOpen(), document.activeElement]).toEqual(["web", "web", "Web", false, trigger]);
    trigger.click();
    key(document.activeElement, "ArrowLeft");
    expect(document.activeElement.dataset.value).toBe("eng");
    key(document.activeElement, "Escape");
    expect([select.isOpen(), document.activeElement]).toEqual([false, trigger]);
    expect(tree.hidden).toBe(true);
    lifecycle(select, "tree-select");
  });
  it("multiple keeps the tree open and toggles; leaves-only refuses branches", () => {
    const select = mount(ui.TreeSelect({ label: "Teams", options: TREE, multiple: true, selectable: "leaves" }));
    select.open();
    key(document.activeElement, "Enter");
    expect([select.getValue(), document.querySelector("[data-value=eng]").getAttribute("aria-expanded")]).toEqual([[], "true"]);
    key(document.activeElement, "ArrowDown");
    key(document.activeElement, "Enter");
    expect([select.getValue(), select.isOpen()]).toEqual([["web"], true]);
  });
});

describe("Cascader", () => {
  const OPTIONS = [{ value: "eu", label: "Europe", children: [{ value: "de", label: "Germany", children: [{ value: "ber", label: "Berlin" }] }] }, { value: "na", label: "North America" }];
  it("opens a column per level, chooses the path of a leaf and shows the labels", () => {
    const onChange = vi.fn();
    const c = mount(ui.Cascader({ label: "Location", options: OPTIONS, onChange }));
    const trigger = c.querySelector("[role=combobox]");
    trigger.click();
    expect(document.querySelectorAll(".vui-cascader__column").length).toBe(1);
    key(document.activeElement, "ArrowRight");
    expect([document.querySelectorAll(".vui-cascader__column").length, document.activeElement.dataset.value]).toEqual([2, "de"]);
    key(document.activeElement, "Enter");
    key(document.activeElement, "Enter");
    expect([c.getValue(), c.getLabels(), trigger.textContent, onChange.mock.calls[0][0], c.isOpen()]).toEqual([["eu", "de", "ber"], ["Europe", "Germany", "Berlin"], "Europe / Germany / Berlin", ["eu", "de", "ber"], false]);
    trigger.click();
    expect(document.querySelectorAll(".vui-cascader__column").length).toBe(3);
    key(document.activeElement, "ArrowLeft");
    expect(document.activeElement.dataset.value).toBe("de");
    key(document.activeElement, "Escape");
    expect(document.activeElement).toBe(trigger);
    lifecycle(c, "cascader");
  });
});

describe("EmojiPicker", () => {
  it("searches by name, names every emoji, moves in the grid and remembers recent picks", () => {
    const onSelect = vi.fn();
    const picker = mount(ui.EmojiPicker({ onSelect, storageKey: "emoji-test", columns: 4 }));
    picker.search("thumbs");
    const cells = [...picker.querySelectorAll(".vui-emoji__cell")];
    expect(cells.map((c) => c.getAttribute("aria-label"))).toEqual(["thumbs up yes", "thumbs down no"]);
    cells[0].click();
    expect(onSelect.mock.calls[0][0]).toEqual({ char: "👍", name: "thumbs up yes" });
    picker.search("");
    expect(picker.querySelector(".vui-emoji__heading").textContent).toBe("Recently used");
    const all = [...picker.querySelectorAll(".vui-emoji__cell")];
    all[0].focus();
    key(all[0], "ArrowDown");
    expect(document.activeElement).toBe(all[4]);
    picker.search("zzzz");
    expect(picker.querySelector("[role=status]").textContent).toBe("No emoji match “zzzz”.");
    lifecycle(picker, "emoji-picker");
  });
});

describe("SortMenu", () => {
  it("says the order on its button and changes field and direction from radio items", () => {
    const onChange = vi.fn();
    const sort = mount(ui.SortMenu({ fields: [{ value: "updated", label: "Updated", ascending: "oldest first", descending: "newest first" }, { value: "name", label: "Name" }], defaultValue: { field: "updated", direction: "desc" }, onChange }));
    expect(sort.trigger.textContent).toBe("Sort: Updated, newest first");
    sort.trigger.click();
    [...document.querySelectorAll("[role=menuitemradio]")].find((i) => i.textContent.includes("Name")).click();
    expect([sort.getValue(), onChange.mock.calls[0][0], sort.trigger.textContent]).toEqual([{ field: "name", direction: "desc" }, { field: "name", direction: "desc" }, "Sort: Name, descending"]);
    sort.setValue({ direction: "asc" });
    expect(sort.trigger.textContent).toBe("Sort: Name, ascending");
    lifecycle(sort, "sort-menu");
  });
});

describe("ViewSwitcher", () => {
  it("is a radio group that remembers the view", () => {
    const onChange = vi.fn();
    const views = [{ value: "list", label: "List", icon: "list-bullet" }, { value: "board", label: "Board", icon: "columns" }];
    const v = mount(ui.ViewSwitcher({ views, storageKey: "view-test", controls: "results", onChange }));
    expect([v.getAttribute("role"), v.getAttribute("aria-controls"), v.getValue(), v.querySelectorAll("input")[1].getAttribute("aria-label")]).toEqual(["radiogroup", "results", "list", "Board"]);
    v.querySelectorAll("input")[1].click();
    expect([v.getValue(), onChange.mock.calls[0][0], localStorage.getItem("view-test")]).toEqual(["board", "board", "board"]);
    const again = mount(ui.ViewSwitcher({ views, storageKey: "view-test" }));
    expect(again.getValue()).toBe("board");
    lifecycle(v, "view-switcher");
  });
});

describe("DensityControl", () => {
  it("sets data-density on its target and remembers it", () => {
    const target = document.createElement("div");
    const d = mount(ui.DensityControl({ target, storageKey: "density-test" }));
    expect([target.dataset.density, d.getValue()]).toEqual(["normal", "normal"]);
    d.querySelector("input[value=compact]").click();
    expect([target.dataset.density, localStorage.getItem("density-test")]).toEqual(["compact", "compact"]);
    d.setValue("huge");
    expect(d.getValue()).toBe("compact");
    lifecycle(d, "density-control");
    expect(target.hasAttribute("data-density")).toBe(false);
  });
});

describe("SavedViewMenu", () => {
  it("applies, saves with the current state, persists and deletes views", () => {
    const onApply = vi.fn();
    const menu = mount(ui.SavedViewMenu({ views: [{ id: "a", name: "Open" }, { id: "b", name: "Mine" }], storageKey: "views-test", getState: () => ({ q: 1 }), onApply }));
    expect(menu.trigger.getAttribute("aria-label")).toBe("Views: Open");
    menu.apply("b");
    expect([menu.getCurrent(), onApply.mock.calls[0][0].name]).toEqual(["b", "Mine"]);
    const view = menu.save("  Due soon ");
    expect([view.name, view.state, menu.getCurrent(), JSON.parse(localStorage.getItem("views-test")).length]).toEqual(["Due soon", { q: 1 }, view.id, 3]);
    menu.deleteView(view.id);
    expect([menu.getViews().length, menu.getCurrent()]).toEqual([2, "a"]);
    expect(menu.save("   ")).toBe(null);
    lifecycle(menu, "saved-view-menu");
  });
});

describe("Hotkey", () => {
  it("parses mod keys, shows them, triggers outside fields only and labels its control", () => {
    expect(ui.Hotkey).toBeTypeOf("function");
    const onTrigger = vi.fn();
    const button = mount(ui.Button({ label: "Search" }));
    const hotkey = mount(ui.Hotkey({ keys: "ctrl+k", for: button, onTrigger }));
    expect([hotkey.tagName, [...hotkey.querySelectorAll(".vui-kbd__key")].map((k) => k.textContent), button.getAttribute("aria-keyshortcuts")]).toEqual(["KBD", ["Ctrl", "K"], "Control+K"]);
    document.body.dispatchEvent(new KeyboardEvent("keydown", { key: "k", ctrlKey: true, bubbles: true, cancelable: true }));
    expect(onTrigger).toHaveBeenCalledTimes(1);
    document.body.dispatchEvent(new KeyboardEvent("keydown", { key: "k", bubbles: true, cancelable: true }));
    const field = mount(ui.Input({ label: "x" })).control;
    field.dispatchEvent(new KeyboardEvent("keydown", { key: "k", ctrlKey: true, bubbles: true, cancelable: true }));
    expect(onTrigger).toHaveBeenCalledTimes(1);
    hotkey.update({ allowInFields: true });
    field.dispatchEvent(new KeyboardEvent("keydown", { key: "k", ctrlKey: true, bubbles: true, cancelable: true }));
    expect(onTrigger).toHaveBeenCalledTimes(2);
    hotkey.destroy();
    document.body.dispatchEvent(new KeyboardEvent("keydown", { key: "k", ctrlKey: true, bubbles: true, cancelable: true }));
    expect(onTrigger).toHaveBeenCalledTimes(2);
    expect(hotkey.dataset.vui).toBe("hotkey");
  });
});

describe("CookieNotice", () => {
  it("is a named region that stays dismissed", () => {
    const onAccept = vi.fn();
    const notice = mount(ui.CookieNotice({ storageKey: "cookie-test", policyHref: "/cookies", onAccept }));
    expect([notice.getAttribute("role"), notice.getAttribute("aria-label"), notice.hidden, notice.querySelector("a").getAttribute("href")]).toEqual(["region", "Cookie notice", false, "/cookies"]);
    notice.querySelector("button").click();
    expect(onAccept).toHaveBeenCalled();
    expect([notice.hidden, notice.isAccepted()]).toEqual([true, true]);
    expect(mount(ui.CookieNotice({ storageKey: "cookie-test" })).hidden).toBe(true);
    notice.reset();
    expect(notice.hidden).toBe(false);
    lifecycle(notice, "cookie-notice");
  });
});

describe("OfflineBanner", () => {
  it("shows while offline, says back online, then hides", () => {
    vi.useFakeTimers();
    const onChange = vi.fn();
    const banner = mount(ui.OfflineBanner({ onRetry: () => {}, backOnlineFor: 1000, onChange }));
    expect([banner.getAttribute("role"), banner.hidden]).toEqual(["status", true]);
    window.dispatchEvent(new Event("offline"));
    expect([banner.hidden, banner.dataset.state, banner.querySelector("button").textContent, onChange.mock.calls[0][0]]).toEqual([false, "offline", "Try again", false]);
    window.dispatchEvent(new Event("online"));
    expect([banner.dataset.state, banner.textContent]).toEqual(["back", "Back online."]);
    vi.advanceTimersByTime(1100);
    expect(banner.hidden).toBe(true);
    lifecycle(banner, "offline-banner");
  });
});

describe("SaveStatus", () => {
  it("says saving, saved with the time, and offers retry on error", () => {
    const onRetry = vi.fn();
    const status = mount(ui.SaveStatus({ onRetry }));
    status.set("saving");
    expect([status.getAttribute("role"), status.textContent]).toEqual(["status", "Saving…"]);
    status.set("saved", { savedAt: Date.now() - 3 * 60000 });
    expect(status.textContent).toBe("Saved 3 minutes ago");
    status.set("error");
    status.querySelector("button").click();
    expect(status.textContent.startsWith("Couldn't save.")).toBe(true);
    expect(onRetry).toHaveBeenCalled();
    lifecycle(status, "save-status");
  });
});

describe("MaintenanceState", () => {
  it("counts down and retries when the time comes", () => {
    vi.useFakeTimers();
    const onRetry = vi.fn();
    const state = mount(ui.MaintenanceState({ until: Date.now() + 2000, onRetry, statusHref: "https://status.example.com" }));
    const section = state.querySelector("section");
    expect([section.getAttribute("aria-labelledby"), state.querySelector("h1").textContent, state.querySelector("[role=timer]").textContent]).toEqual([state.querySelector("h1").id, "Down for maintenance", "Back in about 0:02"]);
    vi.advanceTimersByTime(2100);
    expect([onRetry.mock.calls.length, state.querySelector("[role=timer]").textContent]).toEqual([1, "We should be back now."]);
    lifecycle(state, "maintenance-state");
  });
});

describe("NotFoundState", () => {
  it("shows the path as text, searches and links only to safe places", () => {
    const onSearch = vi.fn();
    const state = mount(ui.NotFoundState({ path: "/docs/x", onSearch, links: [{ label: "Docs", href: "/docs" }, { label: "Bad", href: "javascript:x" }] }));
    expect([state.querySelector("code").textContent, state.querySelectorAll("nav a").length, state.querySelector("[role=search]") !== null]).toEqual(["/docs/x", 1, true]);
    state.querySelector("input").value = "button";
    state.querySelector("form").dispatchEvent(new Event("submit", { cancelable: true }));
    expect(onSearch).toHaveBeenCalledWith("button");
    lifecycle(state, "not-found-state");
  });
});

describe("ForbiddenState", () => {
  it("requests access once and reports the result", async () => {
    const onRequestAccess = vi.fn(() => Promise.resolve());
    const state = mount(ui.ForbiddenState({ resource: "Q4 budget", onRequestAccess }));
    expect(state.querySelector(".vui-page-state__text").textContent).toBe("You need permission to open Q4 budget.");
    expect(await state.requestAccess()).toBe(true);
    expect([state.isSent(), state.querySelector("button").disabled, state.querySelector("[role=status]").textContent.length > 10]).toEqual([true, true, true]);
    expect(await state.requestAccess()).toBe(false);
    expect(onRequestAccess).toHaveBeenCalledTimes(1);
    lifecycle(state, "forbidden-state");
  });
});

describe("Announcement", () => {
  it("shows once per id, and dismissing moves focus to main", () => {
    const main = document.body.appendChild(document.createElement("main"));
    const onDismiss = vi.fn();
    const a = mount(ui.Announcement({ id: "x1", title: "Saved views", items: ["One"], storageKey: "ann-test", onDismiss }));
    expect([a.getAttribute("aria-labelledby"), a.hidden]).toEqual([a.querySelector("h2").id, false]);
    a.querySelector("button").click();
    expect([a.hidden, a.isDismissed(), document.activeElement, onDismiss.mock.calls.length]).toEqual([true, true, main, 1]);
    expect(mount(ui.Announcement({ id: "x1", title: "Saved views", storageKey: "ann-test" })).hidden).toBe(true);
    expect(mount(ui.Announcement({ id: "x2", title: "Next", storageKey: "ann-test" })).hidden).toBe(false);
    a.reset();
    expect(a.hidden).toBe(false);
    lifecycle(a, "announcement");
  });
});

describe("Composer", () => {
  it("sends on Enter, keeps Shift+Enter, is busy while sending and keeps the text on failure", async () => {
    let fail = false;
    const onSend = vi.fn(() => (fail ? Promise.reject(new Error("Offline")) : Promise.resolve()));
    const c = mount(ui.Composer({ label: "Message", maxLength: 30, onSend }));
    const area = c.control;
    const send = c.querySelector("button");
    expect([area.getAttribute("aria-label"), send.disabled]).toEqual(["Message", true]);
    type(area, "Hello");
    expect(send.disabled).toBe(false);
    key(area, "Enter", { shiftKey: true });
    expect(onSend).not.toHaveBeenCalled();
    key(area, "Enter");
    await vi.waitFor(() => expect(area.value).toBe(""));
    expect(onSend).toHaveBeenCalledWith("Hello");
    fail = true;
    type(area, "x".repeat(25));
    expect(c.querySelector(".vui-composer__count").textContent).toBe("5 characters left");
    expect(await c.submit()).toBe(false);
    expect([area.value.length, c.querySelector("[role=alert]").textContent]).toEqual([25, "Offline"]);
    lifecycle(c, "composer");
  });
});

describe("Comment", () => {
  it("edits inline, confirms a delete and labels itself by author", async () => {
    const onEdit = vi.fn();
    const onDelete = vi.fn();
    const comment = mount(ui.Comment({ author: "Ana", text: "Hi", time: Date.now() - 120000, own: true, onEdit, onDelete, onReply: () => {} }));
    expect([comment.getAttribute("aria-label"), comment.querySelector("time").textContent, [...comment.querySelectorAll("button")].map((b) => b.textContent)]).toEqual(["Comment by Ana", "2 minutes ago", ["Reply", "Edit", "Delete"]]);
    [...comment.querySelectorAll("button")].find((b) => b.textContent === "Edit").click();
    const area = comment.querySelector("textarea");
    area.value = "Hello";
    [...comment.querySelectorAll("button")].find((b) => b.textContent === "Save").click();
    await vi.waitFor(() => expect(comment.querySelector(".vui-comment__body")?.textContent).toBe("Hello"));
    expect([onEdit.mock.calls[0][0], comment.textContent.includes("edited")]).toEqual(["Hello", true]);
    [...comment.querySelectorAll("button")].find((b) => b.textContent === "Delete").click();
    expect(comment.querySelector("[role=group]").getAttribute("aria-label")).toBe("Delete this comment?");
    [...comment.querySelectorAll("button")].find((b) => b.textContent === "Delete").click();
    await vi.waitFor(() => expect(comment.hidden).toBe(true));
    expect(onDelete).toHaveBeenCalled();
    lifecycle(comment, "comment");
  });
});

describe("CommentThread", () => {
  it("adds comments and replies, hides older replies, and opens a reply box", async () => {
    const onReply = vi.fn();
    const thread = mount(ui.CommentThread({ label: "Discussion", visibleReplies: 1, onReply, comments: [{ id: "1", author: "Ana", text: "Q?", replies: [{ id: "2", author: "Ben", text: "A" }, { id: "3", author: "Chen", text: "B" }] }] }));
    expect([thread.querySelector("h2").textContent, thread.querySelector(".vui-thread__more").textContent]).toEqual(["Discussion (3)", "Show 1 earlier replies"]);
    thread.querySelector(".vui-thread__more").click();
    expect(thread.querySelectorAll(".vui-thread__replies [data-vui=comment]").length).toBe(2);
    thread.openReply("1");
    const replyArea = thread.querySelector(".vui-thread__reply textarea");
    expect(replyArea.getAttribute("aria-label")).toBe("Reply to Ana");
    type(replyArea, "Thanks");
    await thread.querySelector(".vui-thread__reply [data-vui=composer]").submit();
    expect([onReply.mock.calls[0], thread.getComments()[0].replies.length, thread.querySelector("h2").textContent]).toEqual([["1", "Thanks"], 3, "Discussion (4)"]);
    const composer = thread.querySelector(".vui-thread__new [data-vui=composer]");
    composer.setValue("New point");
    await composer.submit();
    expect(thread.getComments().length).toBe(2);
    lifecycle(thread, "comment-thread");
  });
});

describe("ReactionBar", () => {
  it("toggles your reaction and names each button with its count", () => {
    const onToggle = vi.fn();
    const bar = mount(ui.ReactionBar({ picker: false, reactions: [{ emoji: "👍", name: "thumbs up", count: 3, mine: true }, { emoji: "🎉", name: "party", count: 1 }], onToggle }));
    const byEmoji = (e) => [...bar.querySelectorAll("[data-emoji]")].find((b) => b.dataset.emoji === e);
    const thumbs = byEmoji("👍");
    expect([bar.getAttribute("aria-label"), thumbs.getAttribute("aria-pressed"), thumbs.getAttribute("aria-label")]).toEqual(["Reactions", "true", "thumbs up: 3, you reacted"]);
    thumbs.click();
    expect([bar.getValue()[0], onToggle.mock.calls[0]]).toEqual([{ emoji: "👍", name: "thumbs up", count: 2, mine: false }, ["👍", false]]);
    byEmoji("🎉").click();
    expect(bar.getValue()[1]).toEqual({ emoji: "🎉", name: "party", count: 2, mine: true });
    byEmoji("🎉").click();
    expect(bar.getValue()[1]).toEqual({ emoji: "🎉", name: "party", count: 1, mine: false });
    bar.toggle("🚀", "rocket");
    expect(bar.getValue().at(-1)).toEqual({ emoji: "🚀", name: "rocket", count: 1, mine: true });
    lifecycle(bar, "reaction-bar");
  });
});

describe("ReadReceipt", () => {
  it("says who read it and offers retry on failure", () => {
    const onRetry = vi.fn();
    const r = mount(ui.ReadReceipt({ status: "read", readers: ["Ana", "Ben", "Chen"], onRetry }));
    expect([r.getAttribute("role"), r.querySelector(".vui-receipt__text").textContent]).toEqual(["status", "Seen by Ana and 2 others"]);
    r.set("read", ["Ana", "Ben"]);
    expect(r.querySelector(".vui-receipt__text").textContent).toBe("Seen by Ana and Ben");
    r.set("failed");
    r.querySelector("button").click();
    expect([r.getStatus(), onRetry.mock.calls.length]).toEqual(["failed", 1]);
    lifecycle(r, "read-receipt");
  });
});

describe("InboxRow", () => {
  it("has separate select, star and open controls; opening marks it read", () => {
    const onOpen = vi.fn();
    const onStar = vi.fn();
    const onSelect = vi.fn();
    const row = mount(ui.InboxRow({ from: "Ana", subject: "Release", preview: "Ready", unread: true, onOpen, onStar, onSelect }));
    expect([row.getAttribute("aria-label"), row.querySelector("input").getAttribute("aria-label"), row.querySelector(".vui-inbox-row__open").textContent.startsWith("Unread, Ana")]).toEqual(["Unread, Ana: Release", "Select message from Ana", true]);
    row.querySelector("input").click();
    row.querySelector(".vui-inbox-row__star").click();
    row.querySelector(".vui-inbox-row__open").click();
    expect([onSelect.mock.calls[0][0], onStar.mock.calls[0][0], onOpen.mock.calls.length, row.isUnread(), row.getAttribute("aria-label")]).toEqual([true, true, 1, false, "Ana: Release"]);
    expect(row.querySelector(".vui-inbox-row__open button, .vui-inbox-row__open input")).toBeNull();
    lifecycle(row, "inbox-row");
  });
});

describe("ActivityItem", () => {
  it("is a list item with the event, the time and a details toggle", () => {
    const item = ui.ActivityItem({ actor: "Ana", action: "moved", target: "Bug", time: Date.now() - 3600000, details: "In progress → Done" });
    mount(document.createElement("ol")).append(item);
    const toggle = item.querySelector(".vui-activity__toggle");
    expect([item.tagName, item.querySelector(".vui-activity__line").textContent.startsWith("Ana moved Bug"), item.querySelector("time").textContent, toggle.getAttribute("aria-expanded")]).toEqual(["LI", true, "1 hour ago", "false"]);
    toggle.click();
    expect([item.isOpen(), item.querySelector(".vui-activity__details").hidden]).toEqual([true, false]);
    lifecycle(item, "activity-item");
  });
});

describe("Feed", () => {
  it("is a feed of numbered articles that loads more and moves with Page keys", async () => {
    let page = 0;
    const onLoadMore = vi.fn(() => Promise.resolve(++page < 2 ? ["c", "d"] : false));
    const feed = mount(ui.Feed({ label: "Updates", items: ["a", "b"], auto: false, onLoadMore }));
    const list = feed.querySelector("[role=feed]");
    const articles = () => [...list.querySelectorAll("article")];
    expect([list.getAttribute("aria-label"), articles().map((a) => a.getAttribute("aria-posinset")), articles()[0].getAttribute("aria-setsize")]).toEqual(["Updates", ["1", "2"], "-1"]);
    articles()[0].focus();
    key(articles()[0], "PageDown");
    expect(document.activeElement).toBe(articles()[1]);
    await feed.loadMore();
    expect([feed.count(), list.getAttribute("aria-busy")]).toEqual([4, "false"]);
    await feed.loadMore();
    expect([feed.isDone(), articles()[0].getAttribute("aria-setsize"), feed.querySelector("[role=status]").textContent]).toEqual([true, "4", "You're all caught up."]);
    expect(onLoadMore).toHaveBeenCalledTimes(2);
    feed.addItems(["e"]);
    expect(feed.count()).toBe(5);
    lifecycle(feed, "feed");
  });
});

describe("AnchorLinks", () => {
  it("links to sections, marks the current one and moves focus to the section", () => {
    const section = mount(Object.assign(document.createElement("section"), { id: "setup" }));
    globalThis.scrollTo = vi.fn();
    const nav = mount(ui.AnchorLinks({ links: [{ href: "#setup", label: "Setup" }, { href: "javascript:x", label: "Bad" }] }));
    expect([nav.tagName, nav.getAttribute("aria-label"), nav.querySelectorAll("a").length]).toEqual(["NAV", "On this page", 1]);
    nav.querySelector("a").click();
    expect([document.activeElement, nav.querySelector("a").getAttribute("aria-current"), nav.getCurrent()]).toEqual([section, "location", "#setup"]);
    lifecycle(nav, "anchor-links");
  });
});

describe("Coachmark", () => {
  it("is a named beacon that opens a hint and stays dismissed", () => {
    const target = mount(ui.Button({ label: "Export" }));
    const coach = mount(ui.Coachmark({ id: "c1", target, title: "Export is here", body: "CSV", storageKey: "coach-test" }));
    const beacon = coach.querySelector(".vui-coachmark__beacon");
    expect(beacon.getAttribute("aria-label")).toBe("Tip: Export is here");
    beacon.click();
    expect(beacon.getAttribute("aria-expanded")).toBe("true");
    [...document.querySelectorAll("button")].find((b) => b.textContent === "Got it").click();
    expect([coach.hidden, coach.isDismissed(), document.activeElement]).toEqual([true, true, target]);
    expect(mount(ui.Coachmark({ id: "c1", target, title: "x", storageKey: "coach-test" })).hidden).toBe(true);
    coach.reset();
    expect(coach.hidden).toBe(false);
    lifecycle(coach, "coachmark");
  });
});

describe("Hotspot", () => {
  it("places numbered, named points that open their notes", () => {
    const hs = mount(ui.Hotspot({ src: "/a.png", alt: "Map", spots: [{ x: 20, y: 30, label: "Ridge", content: "High" }, { x: 150, y: -5, label: "Valley" }] }));
    const points = [...hs.querySelectorAll(".vui-hotspot__point")];
    expect([points.map((p) => p.getAttribute("aria-label")), hs.querySelector("img").alt, hs.querySelectorAll(".vui-hotspot__list li").length]).toEqual([["1. Ridge", "2. Valley"], "Map", 2]);
    expect(hs.querySelectorAll(".vui-hotspot__anchor")[1].style.insetInlineStart).toBe("100%");
    points[0].click();
    expect(points[0].getAttribute("aria-expanded")).toBe("true");
    points[0].focus();
    key(points[0], "ArrowRight");
    expect(document.activeElement).toBe(points[1]);
    lifecycle(hs, "hotspot");
  });
});

describe("PromptDialog", () => {
  it("resolves with the text, or null when cancelled, and validates", async () => {
    const p = mount(ui.PromptDialog({ title: "New folder", label: "Name", defaultValue: "Untitled", validate: (t) => (t === "bad" ? "Not that one" : null) }));
    const asked = p.ask();
    const input = document.querySelector("dialog input");
    type(input, "bad");
    [...document.querySelectorAll("dialog button")].find((b) => b.textContent === "OK").click();
    expect(p.isOpen()).toBe(true);
    type(input, "Photos");
    [...document.querySelectorAll("dialog button")].find((b) => b.textContent === "OK").click();
    expect(await asked).toBe("Photos");
    const again = p.ask();
    [...document.querySelectorAll("dialog button")].find((b) => b.textContent === "Cancel").click();
    expect(await again).toBe(null);
    lifecycle(p, "prompt-dialog");
  });
});

describe("FormDialog", () => {
  it("resolves with the values once valid and submitted, or null when cancelled", async () => {
    const onSubmit = vi.fn();
    const d = mount(ui.FormDialog({ title: "Invite", fields: () => [ui.EmailInput({ label: "Email", name: "email", required: true })], onSubmit }));
    const asked = d.ask();
    const submit = () => [...document.querySelectorAll("dialog button")].find((b) => b.textContent === "Save").click();
    submit();
    await Promise.resolve();
    expect(d.isOpen()).toBe(true);
    type(document.querySelector("dialog input"), "ana@example.com");
    submit();
    expect(await asked).toEqual({ email: "ana@example.com" });
    expect(onSubmit).toHaveBeenCalledWith({ email: "ana@example.com" });
    const again = d.ask();
    [...document.querySelectorAll("dialog button")].find((b) => b.textContent === "Cancel").click();
    expect(await again).toBe(null);
    lifecycle(d, "form-dialog");
  });
});

describe("InfiniteScroll", () => {
  it("appends loaded nodes, is busy meanwhile, and stops at the end", async () => {
    let n = 0;
    const onLoadMore = vi.fn(() => Promise.resolve(++n < 3 ? [document.createElement("p")] : false));
    const inf = mount(ui.InfiniteScroll({ children: [document.createElement("p")], onLoadMore }));
    await inf.loadMore();
    expect([inf.content.children.length, inf.content.getAttribute("aria-busy")]).toEqual([2, "false"]);
    await inf.loadMore();
    await inf.loadMore();
    expect([inf.isDone(), inf.querySelector("[role=status]").textContent]).toEqual([true, "No more items"]);
    await inf.loadMore();
    expect(onLoadMore).toHaveBeenCalledTimes(3);
    lifecycle(inf, "infinite-scroll");
  });
});

describe("LoadMore", () => {
  it("says how many are left, announces the result, moves focus and hides at the end", async () => {
    const list = mount(document.createElement("ul"));
    const lm = mount(ui.LoadMore({ loaded: 3, total: 6, pageSize: 3, onLoad: () => { const items = [1, 2, 3].map(() => document.createElement("li")); list.append(...items); return items; } }));
    expect(lm.querySelector("button").textContent).toContain("Show 3 more");
    await lm.load();
    expect([lm.getLoaded(), lm.querySelector("[role=status]").textContent, document.activeElement, lm.hidden]).toEqual([6, "Showing 6 of 6", list.children[0], true]);
    lifecycle(lm, "load-more");
  });
});

describe("SkeletonTable", () => {
  it("is one status with hidden bars shaped like the table", () => {
    const sk = mount(ui.SkeletonTable({ rows: 2, columns: 3, label: "Loading people…" }));
    expect([sk.getAttribute("role"), sk.textContent, sk.querySelectorAll(".vui-skeleton-table__cell").length, sk.querySelector(".vui-skeleton-table__grid").getAttribute("aria-hidden")]).toEqual(["status", "Loading people…", 9, "true"]);
    sk.update({ header: false });
    expect(sk.querySelectorAll(".vui-skeleton-table__cell").length).toBe(6);
    lifecycle(sk, "skeleton-table");
  });
});

describe("ColumnVisibility", () => {
  it("toggles columns, keeps locked and last ones, and reports visible keys", () => {
    const onChange = vi.fn();
    const cv = mount(ui.ColumnVisibility({ columns: [{ key: "name", label: "Name", locked: true }, { key: "email", label: "Email" }, { key: "role", label: "Role", visible: false }], onChange }));
    expect(cv.getValue()).toEqual(["name", "email"]);
    cv.setVisible("name", false);
    expect(cv.getValue()).toEqual(["name", "email"]);
    cv.setVisible("role", true);
    expect([onChange.mock.calls.at(-1)[0], cv.trigger.textContent]).toEqual([["name", "email", "role"], "Columns"]);
    cv.setVisible("email", false);
    expect(cv.trigger.textContent).toBe("Columns (2 of 3)");
    cv.trigger.click();
    const items = [...document.querySelectorAll("[role=menuitemcheckbox]")];
    expect(items.map((i) => i.getAttribute("aria-checked"))).toEqual(["true", "false", "true"]);
    lifecycle(cv, "column-visibility");
  });
});

describe("DisplayMenu", () => {
  it("changes grouping, ordering and properties and resets to the defaults", () => {
    const onChange = vi.fn();
    const dm = mount(ui.DisplayMenu({ groupOptions: [{ value: "status", label: "Status" }, { value: "none", label: "None" }], orderOptions: [{ value: "p", label: "Priority" }], properties: [{ value: "id", label: "ID" }, { value: "due", label: "Due" }], onChange }));
    expect(dm.getValue()).toEqual({ group: "status", order: "p", properties: ["id", "due"] });
    dm.open();
    const select = document.querySelector(".vui-display-menu__panel select");
    select.value = "none";
    select.dispatchEvent(new Event("change", { bubbles: true }));
    document.querySelector(".vui-display-menu__panel [role=switch]").click();
    expect(onChange.mock.calls.at(-1)[0]).toEqual({ group: "none", order: "p", properties: ["due"] });
    [...document.querySelectorAll(".vui-display-menu__panel button")].find((b) => b.textContent === "Reset to default").click();
    expect(dm.getValue()).toEqual({ group: "status", order: "p", properties: ["id", "due"] });
    lifecycle(dm, "display-menu");
  });
});

describe("PropertyTable", () => {
  it("edits values in place by type, saves on Enter and cancels on Escape", async () => {
    const onChange = vi.fn();
    const pt = mount(ui.PropertyTable({ label: "Issue", onChange, properties: [{ key: "points", label: "Points", type: "number", value: 3 }, { key: "done", label: "Done", type: "boolean", value: false }, { key: "id", label: "ID", value: "X-1", readOnly: true }] }));
    expect([pt.querySelector("caption").textContent, pt.querySelector("[data-key=points]").getAttribute("aria-label"), pt.querySelectorAll("button[data-key]").length]).toEqual(["Issue", "Points: 3. Edit", 1]);
    pt.querySelector("[data-key=points]").click();
    const input = pt.querySelector("input[type=number]");
    input.value = "5";
    key(input, "Enter");
    expect([pt.getValue().points, onChange.mock.calls[0].slice(0, 2), document.activeElement]).toEqual([5, ["points", 5], pt.querySelector("[data-key=points]")]);
    pt.edit("points");
    const again = pt.querySelector("input[type=number]");
    again.value = "9";
    key(again, "Escape");
    expect(pt.getValue().points).toBe(5);
    pt.querySelector("[role=switch]").click();
    expect(pt.getValue().done).toBe(true);
    lifecycle(pt, "property-table");
  });
});

describe("PlaybackRate", () => {
  it("names the speed and sets the media's playbackRate", () => {
    const media = document.createElement("audio");
    const pr = mount(ui.PlaybackRate({ media }));
    expect([pr.trigger.textContent, pr.trigger.getAttribute("aria-label")]).toEqual(["1×", "Playback speed: 1×"]);
    pr.trigger.click();
    [...document.querySelectorAll("[role=menuitemradio]")].find((i) => i.textContent === "1.5×").click();
    expect([media.playbackRate, pr.getValue(), pr.trigger.textContent]).toEqual([1.5, 1.5, "1.5×"]);
    media.playbackRate = 2;
    media.dispatchEvent(new Event("ratechange"));
    expect(pr.getValue()).toBe(2);
    lifecycle(pr, "playback-rate");
  });
});

describe("VolumeControl", () => {
  it("mutes and unmutes, reads as a percentage and drives the media", () => {
    const media = document.createElement("audio");
    const vc = mount(ui.VolumeControl({ media, value: 0.6 }));
    const range = vc.querySelector("input");
    const mute = vc.querySelector("button");
    expect([range.getAttribute("aria-valuetext"), mute.getAttribute("aria-label"), media.volume]).toEqual(["60%", "Mute", 0.6]);
    mute.click();
    expect([media.muted, mute.getAttribute("aria-label"), range.getAttribute("aria-valuetext")]).toEqual([true, "Unmute", "Muted"]);
    mute.click();
    range.value = "25";
    range.dispatchEvent(new Event("input", { bubbles: true }));
    expect([vc.getValue(), media.volume]).toEqual([{ volume: 0.25, muted: false }, 0.25]);
    lifecycle(vc, "volume-control");
  });
});

describe("CoverImage", () => {
  it("keeps the focal point as object-position and moves it with arrows when adjustable", () => {
    const onFocalChange = vi.fn();
    const cover = mount(ui.CoverImage({ src: "/a.png", alt: "Team", focal: { x: 30, y: 60 }, onFocalChange, children: "Title" }));
    expect([cover.querySelector("img").style.objectPosition, cover.getAttribute("role"), cover.tabIndex]).toEqual(["30% 60%", "slider", 0]);
    key(cover, "ArrowRight");
    expect([cover.getFocal(), onFocalChange.mock.calls[0][0], cover.getAttribute("aria-valuetext")]).toEqual([{ x: 35, y: 60 }, { x: 35, y: 60 }, "Focus point 35% across, 60% down"]);
    cover.update({ onFocalChange: undefined });
    expect(cover.hasAttribute("role")).toBe(false);
    lifecycle(cover, "cover-image");
  });
});

describe("SeatCounter", () => {
  it("stays at or above used seats and keeps the total current", () => {
    const onChange = vi.fn();
    const seats = mount(ui.SeatCounter({ value: 4, used: 3, pricePerSeat: 10, currency: "EUR", locale: "en", onChange }));
    const [minus, plus] = seats.querySelectorAll("button");
    minus.click();
    expect([seats.getValue(), minus.disabled, seats.querySelector("[role=status]").textContent]).toEqual([3, true, "3 × €10 = €30"]);
    plus.click();
    expect([seats.getValue(), onChange.mock.calls.map((c) => c[0])]).toEqual([4, [3, 4]]);
    seats.setValue(1);
    expect(seats.getValue()).toBe(3);
    lifecycle(seats, "seat-counter");
  });
});

describe("LicenseBadge", () => {
  it("names the licence and opens its summary", () => {
    const lb = mount(ui.LicenseBadge({ spdx: "MIT", href: "https://opensource.org/license/mit" }));
    const badge = lb.querySelector(".vui-license__badge");
    expect([badge.getAttribute("aria-label"), lb.isKnown()]).toEqual(["Licence: MIT License", true]);
    badge.click();
    expect(document.querySelector(".vui-license__panel").textContent).toContain("Commercial use");
    lb.update({ spdx: "Custom-1" });
    expect(lb.isKnown()).toBe(false);
    lifecycle(lb, "license-badge");
  });
});

describe("UsageBar", () => {
  it("is a meter with value text, lists the parts and warns near the limit", () => {
    const ub = mount(ui.UsageBar({ label: "Storage", used: 12.6, limit: 15, unit: "GB", segments: [{ label: "Photos", value: 7.1 }, { label: "Other", value: 5.5 }] }));
    const meter = ub.querySelector("[role=meter]");
    expect([meter.getAttribute("aria-valuenow"), meter.getAttribute("aria-valuetext"), ub.dataset.state, ub.querySelectorAll(".vui-usage__legend li").length]).toEqual(["12.6", "12.6 GB of 15 GB used, 2.4 GB left", "warn", 2]);
    ub.update({ used: 15 });
    expect(ub.dataset.state).toBe("full");
    lifecycle(ub, "usage-bar");
  });
});

describe("Price", () => {
  it("formats by locale, reads an old price in words and says Free", () => {
    const price = mount(ui.Price({ amount: 16, compareAt: 20, currency: "EUR", period: "month", locale: "en" }));
    expect([price.text(), price.querySelector("s").getAttribute("aria-hidden")]).toEqual(["was €20, now €16 / month", "true"]);
    price.update({ amount: 0, compareAt: undefined });
    expect(price.text()).toBe("Free");
    lifecycle(price, "price");
  });
});

describe("PlanPicker", () => {
  it("switches the billing period, updates prices and returns plan and period", () => {
    const onChange = vi.fn();
    const pp = mount(ui.PlanPicker({ locale: "en", plans: [{ id: "free", name: "Free", monthly: 0, yearly: 0 }, { id: "pro", name: "Pro", monthly: 12, yearly: 120 }], value: "pro", onChange }));
    const pro = () => [...pp.querySelectorAll(".vui-plans__card")].find((c) => c.textContent.includes("Pro"));
    expect([pp.querySelector(".vui-plans__save").textContent, pro().querySelector(".vui-price__now").textContent]).toEqual(["save 17%", "€12"]);
    pp.querySelector("input[value=yearly]").click();
    expect([pp.getValue(), pro().querySelector(".vui-price__now").textContent, pro().textContent.includes("billed €120 yearly")]).toEqual([{ plan: "pro", period: "yearly" }, "€10", true]);
    pp.querySelector("input[value=free]").click();
    expect(onChange.mock.calls.at(-1)[0]).toEqual({ plan: "free", period: "yearly" });
    lifecycle(pp, "plan-picker");
  });
});

describe("CouponInput", () => {
  it("applies a valid code as a chip, refuses a bad one with its reason, and removes", async () => {
    const onRemove = vi.fn();
    const ci = mount(ui.CouponInput({ onApply: (code) => (code === "SAVE20" ? { label: "20% off" } : Promise.reject(new Error("Expired"))), onRemove }));
    expect(await ci.apply("old")).toBe(false);
    expect([ci.querySelector("[role=status]").textContent, ci.querySelector("input").getAttribute("aria-invalid")]).toEqual(["Expired", "true"]);
    expect(await ci.apply(" save 20 ")).toBe(true);
    expect([ci.getValue(), ci.querySelector(".vui-coupon__remove").getAttribute("aria-label"), ci.querySelector("[role=status]").textContent]).toEqual(["SAVE20", "Remove code SAVE20", "SAVE20 applied: 20% off"]);
    ci.querySelector(".vui-coupon__remove").click();
    expect([ci.getValue(), onRemove.mock.calls[0][0]]).toEqual([null, "SAVE20"]);
    lifecycle(ci, "coupon-input");
  });
});

describe("KbdChord", () => {
  it("runs on the key sequence in time, not in fields or with modifiers", () => {
    vi.useFakeTimers();
    const onTrigger = vi.fn();
    const b = mount(ui.Button({ label: "Inbox" }));
    const chord = mount(ui.KbdChord({ keys: ["g", "i"], for: b, onTrigger, timeout: 500 }));
    const press = (k, opts = {}, el = document.body) => el.dispatchEvent(new KeyboardEvent("keydown", { key: k, bubbles: true, cancelable: true, ...opts }));
    expect([chord.textContent, b.getAttribute("aria-keyshortcuts")]).toEqual(["G then I", "G I"]);
    press("g"); press("i");
    expect(onTrigger).toHaveBeenCalledTimes(1);
    press("g"); vi.advanceTimersByTime(600); press("i");
    press("g", { ctrlKey: true }); press("i");
    const field = mount(ui.Input({ label: "x" })).control;
    press("g", {}, field); press("i", {}, field);
    expect(onTrigger).toHaveBeenCalledTimes(1);
    lifecycle(chord, "kbd-chord");
  });
});

describe("LiveRegion", () => {
  it("announces text (again when repeated) as status or alert", () => {
    vi.useFakeTimers();
    const live = mount(ui.LiveRegion({ clearAfter: 1000 }));
    expect([live.getAttribute("role"), live.getAttribute("aria-live")]).toEqual(["status", "polite"]);
    live.announce("3 results");
    expect(live.textContent).toBe("");
    vi.advanceTimersByTime(60);
    expect(live.textContent).toBe("3 results");
    live.announce("3 results");
    expect(live.textContent).toBe("");
    vi.advanceTimersByTime(60);
    expect(live.textContent).toBe("3 results");
    vi.advanceTimersByTime(1100);
    expect(live.textContent).toBe("");
    live.update({ politeness: "assertive" });
    expect(live.getAttribute("role")).toBe("alert");
    lifecycle(live, "live-region");
  });
});

describe("RetryAction", () => {
  it("retries by hand and automatically, stops after maxAttempts, and reports success", async () => {
    vi.useFakeTimers();
    let fail = true;
    const onSuccess = vi.fn();
    const r = mount(ui.RetryAction({ auto: true, delays: [1], maxAttempts: 2, onRetry: () => (fail ? Promise.reject(new Error("Down")) : Promise.resolve()), onSuccess }));
    expect(await r.retry()).toBe(false);
    expect(r.querySelector("[role=status]").textContent).toBe("Retrying in 1 s…");
    await vi.advanceTimersByTimeAsync(1100);
    expect([r.getAttempts(), r.querySelector("[role=status]").textContent]).toEqual([2, "Still not working after 2 tries."]);
    fail = false;
    expect(await r.retry()).toBe(true);
    expect([r.getState(), onSuccess.mock.calls.length]).toEqual(["done", 1]);
    lifecycle(r, "retry-action");
  });
});

describe("UnsavedGuard", () => {
  it("shows unsaved changes and blocks unload until saved", () => {
    const guard = mount(ui.UnsavedGuard());
    const unload = () => { const e = new Event("beforeunload", { cancelable: true }); window.dispatchEvent(e); return e.defaultPrevented; };
    expect([guard.isDirty(), guard.textContent, unload()]).toEqual([false, "", false]);
    guard.markDirty();
    expect([guard.getAttribute("role"), guard.textContent, unload()]).toEqual(["status", "Unsaved changes", true]);
    guard.markSaved();
    expect(unload()).toBe(false);
    lifecycle(guard, "unsaved-guard");
  });
});

describe("LocaleSelect", () => {
  it("names locales in their own language and previews formats", () => {
    const onChange = vi.fn();
    const ls = mount(ui.LocaleSelect({ locales: ["en-US", "de-DE"], defaultValue: "en-US", onChange }));
    const select = ls.querySelector("select");
    expect([...select.options].filter((o) => o.value).map((o) => [o.textContent, o.lang])).toEqual([["American English", "en-US"], ["Deutsch (Deutschland)", "de-DE"]]);
    select.value = "de-DE";
    select.dispatchEvent(new Event("change", { bubbles: true }));
    expect([ls.getValue(), onChange.mock.calls[0][0], ls.querySelector(".vui-locale__sample").textContent]).toEqual(["de-DE", "de-DE", "Numbers: 1.234.567,89 · Dates: 24.12.2026"]);
    lifecycle(ls, "locale-select");
  });
});

describe("Stopwatch", () => {
  it("starts, laps, pauses and resets, measuring rather than counting ticks", () => {
    let now = 0;
    vi.spyOn(performance, "now").mockImplementation(() => now);
    const sw = mount(ui.Stopwatch());
    sw.start();
    now = 1500;
    sw.lap();
    now = 4250;
    sw.pause();
    expect([sw.elapsed(), sw.getLaps().map((l) => l.split), sw.querySelector("[role=timer]").textContent, sw.querySelector("[role=status]").textContent]).toEqual([4250, [1500], "0:04.25", "Paused at 0:04.25"]);
    sw.reset();
    expect([sw.elapsed(), sw.getLaps().length, sw.isRunning()]).toEqual([0, 0, false]);
    lifecycle(sw, "stopwatch");
  });
});

describe("Clock", () => {
  it("shows the time in a zone with its place", () => {
    // a fixed moment: the text depends on the hour (en-GB writes 2:14 but 12:05), so a real clock made this pass only part of the day
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-19T17:14:00Z"));
    const clock = mount(ui.Clock({ timeZone: "Asia/Tokyo", label: "Tokyo", locale: "en-GB" }));
    vi.useRealTimers();
    expect([clock.querySelector(".vui-clock__place").textContent, clock.text(), clock.querySelector("time").hasAttribute("datetime")]).toEqual(["Tokyo", "2:14", true]);
    clock.update({ timeZone: "Not/AZone" });
    expect(clock.querySelector(".vui-clock__place").textContent).toBe("Tokyo");
    lifecycle(clock, "clock");
  });
});

describe("SearchHighlight", () => {
  it("marks every query word ignoring case and accents, without parsing HTML", () => {
    const sh = mount(ui.SearchHighlight({ text: "Café hours: the CAFE closes <b>early</b>.", query: "cafe early" }));
    expect([[...sh.querySelectorAll("mark")].map((m) => m.textContent), sh.getMatches(), sh.querySelector("b")]).toEqual([["Café", "CAFE", "early"], 3, null]);
    sh.update({ query: "" });
    expect(sh.querySelectorAll("mark").length).toBe(0);
    lifecycle(sh, "search-highlight");
  });
});

describe("Beacon", () => {
  it("is a labelled image that pulses unless asked not to", () => {
    const b = mount(ui.Beacon({ label: "New" }));
    expect([b.getAttribute("role"), b.getAttribute("aria-label"), b.dataset.pulse]).toEqual(["img", "New", "true"]);
    b.update({ pulse: false, tone: "danger" });
    expect([b.dataset.pulse, b.dataset.tone]).toEqual(["false", "danger"]);
    lifecycle(b, "beacon");
  });
});

describe("ConsentBanner", () => {
  it("rejects or accepts all, or saves chosen categories with required ones locked on", () => {
    const onSave = vi.fn();
    const cats = [{ id: "necessary", label: "Necessary", required: true }, { id: "analytics", label: "Analytics" }, { id: "ads", label: "Ads" }];
    const cb = mount(ui.ConsentBanner({ categories: cats, storageKey: "consent-test", onSave }));
    expect([cb.getAttribute("role"), cb.getAttribute("aria-label"), cb.hidden]).toEqual(["region", "Privacy choices", false]);
    [...cb.querySelectorAll("button")].find((b) => b.textContent === "Reject all").click();
    expect([onSave.mock.calls[0][0], cb.hidden]).toEqual([{ necessary: true, analytics: false, ads: false }, true]);
    cb.open();
    const switches = [...cb.querySelectorAll("[role=switch]")];
    expect(switches[0].disabled).toBe(true);
    switches[1].click();
    [...cb.querySelectorAll("button")].find((b) => b.textContent === "Save choices").click();
    expect([cb.getConsent(), JSON.parse(localStorage.getItem("consent-test")).at.length > 10]).toEqual([{ necessary: true, analytics: true, ads: false }, true]);
    expect(mount(ui.ConsentBanner({ categories: cats, storageKey: "consent-test" })).hidden).toBe(true);
    lifecycle(cb, "consent-banner");
  });
});

describe("ChangelogList", () => {
  it("lists versions as sections and filters by kind", () => {
    const cl = mount(ui.ChangelogList({ entries: [{ version: "2.0.0", date: "2026-12-01", items: [{ type: "added", text: "A" }, { type: "fixed", text: "B" }] }, { version: "1.0.0", items: [{ type: "added", text: "C" }] }] }));
    expect([cl.querySelectorAll("section").length, cl.querySelector("h3").textContent.startsWith("2.0.0"), cl.querySelector("time").getAttribute("datetime")]).toEqual([2, true, "2026-12-01"]);
    [...cl.querySelectorAll(".vui-changelog__filter")].find((b) => b.textContent === "Fixed").click();
    expect([cl.querySelectorAll(".vui-changelog__item").length, cl.querySelectorAll("section").length, cl.querySelector("[role=status]").textContent, cl.getFilter()]).toEqual([1, 1, "1 changes shown", "fixed"]);
    lifecycle(cl, "changelog-list");
  });
});

describe("VersionBadge", () => {
  it("compares semantic versions", async () => {
    const { compareVersions } = await import("../src/components/everyday/community.js");
    expect([compareVersions("1.10.0", "1.9.3"), compareVersions("2.0.0-beta.1", "2.0.0"), compareVersions("v1.2.3", "1.2.3")]).toEqual([1, -1, 0]);
    const vb = mount(ui.VersionBadge({ version: "4.2.0", latest: "4.3.0", href: "/changelog" }));
    expect([vb.getState(), vb.querySelector("a").textContent]).toEqual(["behind", "Update available: 4.3.0"]);
    vb.update({ latest: "4.2.0" });
    expect([vb.getState(), vb.textContent]).toEqual(["latest", "v4.2.0Latest"]);
    lifecycle(vb, "version-badge");
  });
});

describe("AssigneePicker", () => {
  it("filters people, moves with arrows and toggles with Enter", () => {
    const onChange = vi.fn();
    const ap = mount(ui.AssigneePicker({ me: "ana", value: ["ben"], people: [{ id: "ana", name: "Ana Ortiz" }, { id: "ben", name: "Ben Okafor" }, { id: "chen", name: "Chen Wei" }], onChange }));
    expect(ap.trigger.getAttribute("aria-label")).toBe("Ben Okafor, Assignees");
    ap.open();
    const search = document.querySelector(".vui-assignee__search");
    expect([...document.querySelectorAll(".vui-assignee__option")].map((o) => o.textContent)[0]).toBe("Assign to me");
    key(search, "Enter");
    expect([ap.getValue(), onChange.mock.calls[0][0]]).toEqual([["ben", "ana"], ["ben", "ana"]]);
    type(search, "che");
    expect(search.getAttribute("aria-activedescendant")).toBe(document.querySelector(".vui-assignee__option").id);
    key(search, "Enter");
    expect([ap.getValue(), ap.trigger.getAttribute("aria-label")]).toEqual([["ben", "ana", "chen"], "Ben Okafor +2, Assignees"]);
    lifecycle(ap, "assignee-picker");
  });
});

describe("Poll", () => {
  it("asks for a choice, records the vote and shows the results as meters", async () => {
    const onVote = vi.fn();
    const poll = mount(ui.Poll({ question: "Tabs or spaces?", options: [{ id: "t", label: "Tabs", votes: 1 }, { id: "s", label: "Spaces", votes: 2 }], onVote }));
    expect(await poll.vote([])).toBe(false);
    expect(poll.querySelector("[role=status]").textContent).toBe("Choose an answer first.");
    poll.querySelector("input[value=t]").click();
    expect(await poll.vote()).toBe(true);
    const meters = [...poll.querySelectorAll("[role=meter]")];
    expect([onVote.mock.calls[0][0], meters.map((m) => m.getAttribute("aria-valuetext")), poll.textContent.includes("Your vote"), poll.hasVoted()]).toEqual([["t"], ["50%, 2 votes", "50%, 2 votes"], true, true]);
    lifecycle(poll, "poll");
  });
});

describe("Likert", () => {
  it("is a radio group per statement over one scale, and validates required answers", () => {
    const onChange = vi.fn();
    const lk = mount(ui.Likert({ required: true, statements: [{ id: "a", text: "Easy" }, { id: "b", text: "Fast" }], onChange }));
    const groups = [...lk.querySelectorAll("[role=radiogroup]")];
    expect([groups.length, groups[0].querySelectorAll("input").length, groups[0].querySelector("input").getAttribute("aria-label")]).toEqual([2, 5, "Strongly disagree"]);
    groups[0].querySelectorAll("input")[3].click();
    expect([lk.getValue(), onChange.mock.calls[0][0]]).toEqual([{ a: 4 }, { a: 4 }]);
    expect([lk.validate(), lk.querySelector(".vui-field__error").textContent, groups[1].hasAttribute("data-invalid")]).toEqual([false, "Answer every statement (1 left).", true]);
    lifecycle(lk, "likert");
  });
});

describe("RankingList", () => {
  it("moves items with buttons, the rank select and Alt+arrows, announcing each move", () => {
    const onChange = vi.fn();
    const rl = mount(ui.RankingList({ items: [{ id: "a", label: "A" }, { id: "b", label: "B" }, { id: "c", label: "C" }], onChange }));
    rl.querySelector("[data-id=c] .vui-ranking__up").click();
    expect([rl.getValue(), rl.querySelector("[role=status]").textContent, document.activeElement]).toEqual([["a", "c", "b"], "C: rank 2 of 3", rl.querySelector("[data-id=c] .vui-ranking__up")]);
    const select = rl.querySelector("[data-id=b] select");
    select.value = "0";
    select.dispatchEvent(new Event("change", { bubbles: true }));
    expect(rl.getValue()).toEqual(["b", "a", "c"]);
    key(rl.querySelector("[data-id=c] select"), "ArrowUp", { altKey: true });
    expect([rl.getValue(), onChange.mock.calls.length]).toEqual([["b", "c", "a"], 3]);
    lifecycle(rl, "ranking-list");
  });
});

describe("LegalLinks", () => {
  it("shows the copyright years and safe legal links in a named nav", () => {
    const onCookieSettings = vi.fn();
    const ll = mount(ui.LegalLinks({ owner: "Acme GmbH", since: 2019, year: 2026, links: [{ label: "Privacy", href: "/privacy" }, { label: "Bad", href: "javascript:x" }], onCookieSettings }));
    expect([ll.querySelector(".vui-legal__copy").textContent, ll.querySelector("nav").getAttribute("aria-label"), ll.querySelectorAll("nav a").length]).toEqual(["© 2019–2026 Acme GmbH", "Legal", 1]);
    ll.querySelector("button").click();
    expect(onCookieSettings).toHaveBeenCalled();
    lifecycle(ll, "legal-links");
  });
});

describe("ShortcutHint", () => {
  it("runs the shortcut, counts real uses and retires after enough", () => {
    const onTrigger = vi.fn();
    const hint = mount(ui.ShortcutHint({ keys: "/", action: "to search", uses: 2, storageKey: "hint-test", onTrigger }));
    expect([hint.textContent, hint.hidden]).toEqual(["Press / to search", false]);
    const press = () => document.body.dispatchEvent(new KeyboardEvent("keydown", { key: "/", bubbles: true, cancelable: true }));
    press();
    expect([onTrigger.mock.calls.length, hint.hidden]).toEqual([1, false]);
    press();
    expect([hint.getUses(), hint.hidden, localStorage.getItem("hint-test")]).toEqual([2, true, "2"]);
    hint.reset();
    expect(hint.hidden).toBe(false);
    lifecycle(hint, "shortcut-hint");
  });
});

describe("EmptySearch", () => {
  it("names the query and offers clear, clear filters and suggestions", () => {
    const onClear = vi.fn();
    const onClearFilters = vi.fn();
    const onSuggestion = vi.fn();
    const es = mount(ui.EmptySearch({ query: "invioce", suggestions: ["invoice"], filtersActive: true, onClear, onClearFilters, onSuggestion }));
    expect([es.getAttribute("role"), es.querySelector("h2").textContent]).toEqual(["status", "No results for “invioce”"]);
    [...es.querySelectorAll("button")].forEach((b) => b.click());
    expect([onSuggestion.mock.calls[0][0], onClear.mock.calls.length, onClearFilters.mock.calls.length]).toEqual(["invoice", 1, 1]);
    lifecycle(es, "empty-search");
  });
});
