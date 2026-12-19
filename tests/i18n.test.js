import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { buildMessageDocs, collectMessages } from "../scripts/messages.mjs";
import { Pagination, RichTextEditor, msg, setMessages, validators } from "../src/index.js";

afterEach(() => {
  setMessages();
  document.body.replaceChildren();
});

describe("built-in text", () => {
  it("returns the English key with its placeholders filled in", () => {
    expect(msg("Page {n}", { n: 3 })).toBe("Page 3");
    expect(msg("Close")).toBe("Close");
    expect(msg("{missing} stays")).toBe("{missing} stays");
  });

  it("uses a replacement string or a plural function, and resets with no argument", () => {
    setMessages({ Close: "Schließen", "{n} selected": ({ n }) => (n === 1 ? "eins" : `${n} viele`) });
    expect(msg("Close")).toBe("Schließen");
    expect(msg("{n} selected", { n: 1 })).toBe("eins");
    expect(msg("{n} selected", { n: 4 })).toBe("4 viele");
    setMessages();
    expect(msg("Close")).toBe("Close");
  });

  it("does not read inherited object properties as translations", () => {
    expect(msg("toString")).toBe("toString");
    expect(msg("Hello {constructor}", {})).toBe("Hello {constructor}");
  });

  it("reaches components built afterwards, including validators and editor tools", () => {
    setMessages({ "Previous page": "Zurück", "Page {n}": "Seite {n}", "This field is required.": "Pflichtfeld.", Bold: "Fett" });
    const pager = Pagination({ pageCount: 3 });
    expect(pager.querySelector('[aria-label="Zurück"]')).not.toBeNull();
    expect(pager.querySelector('[aria-label="Seite 2"]')).not.toBeNull();
    expect(validators.required()("")).toBe("Pflichtfeld.");
    expect(RichTextEditor({ label: "Text" }).querySelector('[aria-label="Fett"]')).not.toBeNull();
  });

  it("lists every key in docs/MESSAGES.md", () => {
    expect(collectMessages()).toEqual(expect.arrayContaining(["Close", "Bold", "date and time", "Hide password", "{name} dropped. Position {n} of {total}."]));
    expect(readFileSync(resolve("docs/MESSAGES.md"), "utf8")).toBe(buildMessageDocs());
  });
});
