// Writes Lauva's own licence and those of everything that ships with it to
// public/licenses.txt. Run after changing a dependency: node scripts/licenses.mjs
import { execSync } from "node:child_process";
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { basename, join } from "node:path";

/** Used while building, on the computer that builds. None of it is sent to anyone. */
const BUILD_ONLY = /^(@img\/|@next\/swc|@next\/env|sharp$|detect-libc|semver$|caniuse-lite|baseline-browser-mapping|postcss$|source-map-js|picocolors|nanoid$)/;

const folders = execSync("npm ls --omit=dev --all --parseable", { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim().split("\n").slice(1);
const byText = new Map();
const missing = [];
for (const folder of new Set(folders)) {
  const { name, version, license } = JSON.parse(readFileSync(join(folder, "package.json"), "utf8"));
  if (BUILD_ONLY.test(name) || name.startsWith("@types/")) continue;
  const file = readdirSync(folder).find((one) => /^licen[cs]e/i.test(one));
  if (!file) missing.push(`${name} ${version}: ${license}`);
  const text = file ? readFileSync(join(folder, file), "utf8").trim() : `Licence: ${license}`;
  byText.set(text, [...(byText.get(text) ?? []), `${name} ${version}`]);
}
const font = "src/app/Inter-LICENSE.txt";
byText.set(readFileSync(font, "utf8").trim(), ["Inter, the typeface"]);
byText.set(readFileSync("src/day/parts/phosphor-LICENSE.txt", "utf8").trim(), ["Phosphor, the icons"]);
byText.set(readFileSync("src/day/parts/name-LICENSE.txt", "utf8").trim(), ["Montserrat Alternates, the lettering of the name"]);
byText.set(readFileSync("src/day/stool/tabler-LICENSE.txt", "utf8").trim(), ["Tabler Icons, the outline of the icon of Stool and a picture for tasks"]);
byText.set(readFileSync("src/day/parts/hugeicons-LICENSE.txt", "utf8").trim(), ["Hugeicons, the house of Home, the feather of Diary and pictures for tasks"]);
byText.set(readFileSync("src/day/parts/lucide-lab-LICENSE.txt", "utf8").trim(), ["Lucide Lab, a picture for tasks"]);

const line = "=".repeat(72);
const parts = [...byText].map(([text, names]) => `${line}\n${[...new Set(names)].sort().join(", ")}\n${line}\n\n${text}\n`);
writeFileSync(
  "public/licenses.txt",
  `${readFileSync("LICENSE", "utf8").split("\n\n").slice(0, 2).join("\n\n")}\n\nLauva uses the work of others, with thanks. Their licences follow.\n\n${parts.sort().join("\n")}`,
);
console.log(`${byText.size} licences written to ${basename("public/licenses.txt")}`);
if (missing.length) console.log(`Without a licence file of their own:\n${missing.join("\n")}`);
