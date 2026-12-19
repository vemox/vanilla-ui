/** The declaration file keeps index.js's stylesheet import, which TypeScript users cannot resolve: remove it. */
import { readFileSync, writeFileSync } from "node:fs";

const file = new URL("../dist/types/index.d.ts", import.meta.url);
writeFileSync(file, readFileSync(file, "utf8").replace(/^import ".+\.css";\r?\n/gm, ""));
