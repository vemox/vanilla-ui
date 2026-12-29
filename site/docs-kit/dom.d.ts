export function h(tag: string, props?: Record<string, unknown> | null, ...children: unknown[]): HTMLElement;
export function icon(name: string): HTMLElement;
export function slug(text: string): string;
export function calm(): boolean;
export function isMac(): boolean;
export function toast(text: string): void;
export function copyText(text: string): Promise<boolean>;
export function copyButton(read: () => string, options?: { name?: string; quiet?: boolean }): HTMLElement;
