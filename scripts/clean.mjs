// Removes what builds, tests and iCloud leave behind. iCloud makes copies such as "stool 2.ts".
// In packages and builds they all go. Elsewhere only one that is the same as its original: any other is named, to look at.
// node scripts/clean.mjs, or npm run clean
import { existsSync, lstatSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { join } from "node:path";

const MADE = new Set(["node_modules", "out", ".next", "test-results"]);
const SKIPPED = new Set([".git", ".git.nosync", ".claude"]);
const COPY = /^(.+) \d+(\.[^/]*)?$/;

let removed = 0;
const differ = [];
function look(folder, made) {
  for (const entry of readdirSync(folder, { withFileTypes: true })) {
    if (SKIPPED.has(entry.name)) continue;
    const path = join(folder, entry.name);
    const [, name, end = ""] = entry.name.match(COPY) ?? [];
    const original = name && join(folder, name + end);
    if (original && existsSync(original)) {
      const same = made || (entry.isFile() && lstatSync(original).isFile() && readFileSync(path).equals(readFileSync(original)));
      if (same) {
        rmSync(path, { recursive: true });
        removed++;
        continue;
      }
      differ.push(path);
    } else if (original && !made) differ.push(path);
    if (entry.isDirectory()) look(path, made || MADE.has(entry.name));
  }
}
look(".", false);
rmSync("test-results", { recursive: true, force: true });
console.log(`${removed} copies removed`);
if (differ.length) console.log(`Not the same as an original, so still there:\n${differ.join("\n")}`);
