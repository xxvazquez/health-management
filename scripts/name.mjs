// Writes src/day/parts/nameShape.ts, the name as it stands under the logo:
// "lauva" in Montserrat Alternates, extra light. Run: node scripts/name.mjs
import { writeFileSync } from "node:fs";
import fontkit from "@pdf-lib/fontkit";

const FROM = "https://raw.githubusercontent.com/google/fonts/main/ofl/montserratalternates";
const read = async (file) => {
  const answer = await fetch(`${FROM}/${file}`);
  if (!answer.ok) throw new Error(`${file}: ${answer.status}`);
  return Buffer.from(await answer.arrayBuffer());
};

const font = fontkit.create(await read("MontserratAlternates-ExtraLight.ttf"));
const BETWEEN = 0.06 * font.unitsPerEm;
const LETTER = { moveTo: "M", lineTo: "L", quadraticCurveTo: "Q", bezierCurveTo: "C", closePath: "Z" };

const points = [];
let at = 0;
let shape = "";
const { glyphs, positions } = font.layout("lauva");
glyphs.forEach((glyph, i) => {
  for (const { command, args } of glyph.path.commands) {
    const moved = args.map((value, n) => Math.round(n % 2 ? -value : value + at));
    for (let n = 0; n < moved.length; n += 2) points.push([moved[n], moved[n + 1]]);
    shape += LETTER[command] + moved.join(" ");
  }
  at += positions[i].xAdvance + BETWEEN;
});
const [xs, ys] = [0, 1].map((n) => points.map((point) => point[n]));
const [left, top] = [Math.min(...xs), Math.min(...ys)];
const box = [left, top, Math.max(...xs) - left, Math.max(...ys) - top].join(" ");

writeFileSync(
  "src/day/parts/nameShape.ts",
  `// Written by scripts/name.mjs, from Montserrat Alternates. Its licence is in public/licenses.txt.\nexport const NAME_BOX = "${box}";\nexport const NAME_SHAPE =\n  "${shape}";\n`,
);
writeFileSync("src/day/parts/name-LICENSE.txt", await read("OFL.txt"));
console.log(box, shape.length);
