export type Scheme = "light" | "dark";
export const theme: { readonly scheme: Scheme; readonly choice: Scheme; readonly code: string | null };
export function onTheme(run: (current: typeof theme, derived: any) => void): () => void;
export function setScheme(choice: Scheme): void;
export function wearCode(code: string | undefined, derived?: unknown): void;
export function isUntouched(): boolean;
