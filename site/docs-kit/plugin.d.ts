export type Scheme = "light" | "dark";
export interface CheckRow { kind: string; label: string; scheme: Scheme; ratio: number | null; min: number; ok: boolean | null; text?: string; note?: string; [extra: string]: unknown }
export interface Repair { token: string; scheme: Scheme; from: string; to: string; was: number; now: number; min: number }
export interface Plugin {
  id: string;
  engine?: {
    sanitize?(part: any): any;
    audit?(state: any, built: any, read?: (value: string) => string): CheckRow[];
    repair?(state: any, row: CheckRow, read: ((value: string) => string) | undefined, built: any): any;
    repairs?(before: any, after: any, builtBefore: any, builtAfter: any): Repair[];
    surprise?(part: any, random: () => number): any;
  };
  old?: { decode?(value: unknown): any; draft?(): any; saved?(): any[]; adopt?(): void };
  importJson?(state: any, value: any): { state: any; taken: number; refused: string[] } | undefined;
  importVariable?(state: any, name: string, value: string, schemes: Scheme[]): any | false | null;
  presets?: { id: string; name: string; text: string; set: Record<string, unknown> }[];
  tabs?: { group: string; items: [string, string][] }[];
  panels?(context: any): Record<string, (filter?: any) => Node[]>;
  checks?(context: any): Node[];
  scenes: { id: string; label: string }[];
  preview: {
    make(id: string, context: { scheme(): Scheme }): HTMLElement;
    clear?(stage: HTMLElement): void;
    paint?(scheme: Scheme): void;
    partAt?(target: EventTarget | null): Element | null;
    nameOf(el: Element): string;
    tokensOf(el: Element): { tokens: string[]; tab?: string };
  };
  variables?(state: any, built: any, scheme: Scheme): Record<string, string>;
  validVariable?(name: string, value: string): boolean;
  changes?(state: any, built: any): number;
  rows?(state: any, built: any): { label: string; light: string[]; dark: string[]; contrast: number }[];
  exports: { id: string; label: string; language: string; type: string; scoped?: boolean; options?: { id: string; label: string }[]; file(state: any): string; text(state: any, options: Record<string, boolean>): string }[];
  lens?: { read(el: Element): { name: string; uses: string; through: string | null }[] | null; type(name: string): string | undefined; valid(name: string, value: string): boolean; set(state: any, name: string, value: string, scheme: Scheme): any; sources?(name: string): string[] };
}
export function getPlugin(): Plugin | null;
export function setPlugin(plugin: Plugin | null | undefined): void;
