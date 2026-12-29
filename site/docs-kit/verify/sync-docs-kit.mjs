import process from "node:process";
import { createHash } from "node:crypto";
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { problems, readManifest } from "./manifest.mjs";

const [from = "docs-design/kit", to = "site/docs-kit"] = process.argv.slice(2);
const source = resolve(from);
const target = resolve(to);
if (source === target) throw new Error("Source and target are the same folder.");
if (!existsSync(join(source, "MANIFEST.sha256"))) throw new Error(`${source} holds no MANIFEST.sha256. Point the first argument at the kit folder.`);
const wrong = problems(source);
if (wrong.length) throw new Error(`The source kit is damaged:\n${wrong.join("\n")}`);
if (existsSync(target) && !existsSync(join(target, "MANIFEST.sha256"))) throw new Error(`${target} exists and is not a docs kit. Nothing was changed.`);

rmSync(target, { recursive: true, force: true });
mkdirSync(target, { recursive: true });
for (const name of [...readManifest(source).keys(), "MANIFEST.sha256"]) cpSync(join(source, name), join(target, name));
const left = problems(target);
if (left.length) throw new Error(`The copy does not match:\n${left.join("\n")}`);
writeFileSync(`${target}.lock`, `${JSON.stringify({ files: readManifest(target).size, manifest: createHash("sha256").update(readFileSync(join(target, "MANIFEST.sha256"))).digest("hex") }, null, 2)}\n`);
console.log(`${readManifest(target).size} files copied to ${to}. Commit the folder and ${to}.lock.`);
