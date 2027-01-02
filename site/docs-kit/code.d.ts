export function codeBlock(source: string, options?: { language?: string; label?: string; bare?: boolean }): { el: HTMLElement; set(source: string, mark?: boolean): void; readonly text: string };
export function tint(source: string, language?: string): (string | HTMLSpanElement)[];
export function watchCode(root: Element): void;
