import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { hashAll } from "./manifest.mjs";

const kit = join(dirname(fileURLToPath(import.meta.url)), "..");
const list = hashAll(kit);
writeFileSync(join(kit, "MANIFEST.sha256"), `${[...list].map(([name, hash]) => `${hash}  ${name}`).join("\n")}\n`);
console.log(`${list.size} files`);
