import { createHash } from "node:crypto";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";

export function hashAll(root) {
  const found = new Map();
  const walk = (folder) => {
    for (const name of readdirSync(folder).sort()) {
      const path = join(folder, name);
      const short = relative(root, path).split(sep).join("/");
      if (short === "MANIFEST.sha256" || name === ".DS_Store") continue;
      if (statSync(path).isDirectory()) walk(path);
      else found.set(short, createHash("sha256").update(readFileSync(path)).digest("hex"));
    }
  };
  walk(root);
  return found;
}

export function readManifest(root) {
  const lines = readFileSync(join(root, "MANIFEST.sha256"), "utf8").trim().split("\n");
  return new Map(lines.map((line) => [line.slice(66), line.slice(0, 64)]));
}

export function problems(root) {
  const wanted = readManifest(root);
  const found = hashAll(root);
  return [
    ...[...wanted].filter(([name]) => !found.has(name)).map(([name]) => `missing: ${name}`),
    ...[...wanted].filter(([name, hash]) => found.has(name) && found.get(name) !== hash).map(([name]) => `changed: ${name}`),
    ...[...found.keys()].filter((name) => !wanted.has(name)).map((name) => `not in the manifest: ${name}`),
  ];
}
