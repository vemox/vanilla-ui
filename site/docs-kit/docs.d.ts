import type { DocsConfig, Shell } from "./shell.js";
import type { Plugin } from "./plugin.js";

export type Clean = () => void;
export type Content = string | Node | Content[];
export interface Item { id: string; name: string; title: string; group: string; summary: string; keywords?: string[]; href: string; [extra: string]: unknown }
export interface Knob { name: string; kind: "boolean" | "choice" | "text" | "number"; choices?: string[]; value?: unknown }
export type Values = Record<string, unknown>;
export interface Example { title: string; text?: string | null; code: string; render(host: HTMLElement): Clean | void }
export interface OptionRow { name: string; type: string; def?: string; required?: boolean; text: Content }
export interface ItemPage {
  knobs: Knob[];
  code(values: Values): string;
  render(host: HTMLElement, values: Values): Clean | void;
  install: { label: string; code: string; lang?: string }[];
  usage?: { title?: string; text?: string | null; code: string; render?(host: HTMLElement): Clean | void };
  variants: Example[];
  api: { title?: string; rows: OptionRow[] }[];
  tokens(host: HTMLElement): { name: string; text: string }[];
  themingText: string;
  a11y: { text: string; keys?: [string, string][] };
  related?: { title: string; href: string }[];
}
export type CallArgument =
  | { key: string; type: "text"; value: string }
  | { key: string; type: "choice"; value: string; choices: string[] }
  | { key: string; type: "flag"; value: boolean }
  | { key: string; type: "number"; value: number; min: number; max: number; step?: number }
  | { key: string; type: "numbers"; value: number[]; min: number; max: number; step?: number };
export interface Call {
  name: string;
  create?: boolean;
  wide?: boolean;
  args: CallArgument[];
  mount(host: HTMLElement, values: any): { node?(): Element | null; update?(values: any): void; destroy?(): void };
}
export interface Guide { id: string; title: string; lead: string; sections(): { title: string; body: Content }[]; page?(context: unknown): unknown }
export interface ReleaseGroup { title: string; items: Content[] }
export interface ReleasePart { id: "components" | "docs"; label: string; intro: Content[]; groups: ReleaseGroup[] }
export interface Release { version: string; date: string | null | undefined; intro: Content[]; groups: ReleaseGroup[]; parts?: ReleasePart[] }
export interface DocsContent {
  path: string;
  noun: { one: string; many: string };
  tagline: string;
  verb?: string;
  items: Item[];
  featured?: string[];
  mount(item: any, host: HTMLElement, options?: { compact?: boolean }): Clean | void;
  page(item: any): ItemPage;
  calls: Call[];
  guides: Guide[];
  releases(): Release[];
  facts: { label: string; value: string; source: string }[];
  install: string;
  claim: string;
  galleryTitle: string;
  usage: { title: string; text: string; code: string };
  colourText: string;
  sister: { title: string; text: string };
  benchTitle?: string;
  bench?(): { node: HTMLElement; destroy?(): void };
  spotlight?(): { node: HTMLElement; destroy?(): void };
  plugin?: Plugin;
  legacy?(path: string): string | undefined;
  routes?: Record<string, (context: { config: DocsConfig; content: DocsContent; shell: Shell }, id: string) => any>;
}
export function createDocs(config: DocsConfig, content: DocsContent): { shell: Shell; go(first?: boolean): Promise<void> } | null;
