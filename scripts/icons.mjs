// Makes every icon from docs/images/logo.webp: node scripts/icons.mjs
import { readFileSync } from "node:fs";
import sharp from "sharp";

const { data, info } = await sharp("docs/images/logo.webp").toColourspace("srgb").removeAlpha().raw().toBuffer({ resolveWithObject: true });
const { width, height } = info;
const total = width * height;
const PAPER = 254;

// The white around the logo, reached from a corner, becomes see-through.
// Pale colours inside the logo aren't reached.
const outside = new Uint8Array(total);
const line = [0];
outside[0] = 1;
const isPaper = (i) => Math.min(data[i * 3], data[i * 3 + 1], data[i * 3 + 2]) >= PAPER - 6;
while (line.length) {
  const i = line.pop();
  const x = i % width;
  for (const next of [x > 0 && i - 1, x < width - 1 && i + 1, i >= width && i - width, i < total - width && i + width])
    if (next !== false && !outside[next] && isPaper(next)) {
      outside[next] = 1;
      line.push(next);
    }
}

// An edge pixel is part logo, part white. Its colour comes from just inside
// the edge, and how much white was mixed in becomes how see-through it is.
const cut = Buffer.alloc(total * 4);
const near = (i, reach) => {
  const around = [];
  for (let dy = -reach; dy <= reach; dy++) for (let dx = -reach; dx <= reach; dx++) around.push(i + dy * width + dx);
  return around.filter((j) => j >= 0 && j < total);
};
for (let i = 0; i < total; i++) {
  if (outside[i]) continue;
  let from = i;
  let alpha = 1;
  if (near(i, 2).some((j) => outside[j])) {
    const white = (j) => data[j * 3] + data[j * 3 + 1] + data[j * 3 + 2];
    from = near(i, 4).filter((j) => !outside[j]).reduce((a, b) => (white(b) < white(a) ? b : a), i);
    alpha = Math.min(1, (3 * PAPER - white(i)) / Math.max(1, 3 * PAPER - white(from)));
  }
  data.copy(cut, i * 4, from * 3, from * 3 + 3);
  cut[i * 4 + 3] = Math.round(alpha * 255);
}
const mark = await sharp(cut, { raw: { width, height, channels: 4 } }).trim({ background: "#0000", threshold: 0 }).png().toBuffer();

const CLEAR = "#0000";
const WHITE = "#fff";

/** The logo in the middle of a square, as wide as the given share of it. */
async function square(size, share, background) {
  const input = await sharp(mark).resize({ width: Math.round(size * share) }).toBuffer();
  return sharp({ create: { width: size, height: size, channels: 4, background } }).composite([{ input }]).png({ compressionLevel: 9 });
}
await sharp(mark).resize({ width: 384 }).webp({ quality: 92 }).toFile("public/logo.webp");
// The pictures of the emails, as in the app and in its colours. Email apps keep a picture by its
// name, so a different one needs a new name. Three times as large as shown, for sharp screens.
const css = readFileSync("src/day/styles/day.css", "utf8");
const token = (name, from = css) => from.match(new RegExp(`--${name}: (#\\w+)`))[1];
const quoted = (text) => [...text.matchAll(/"([^"]+)"/g)].map(([, line]) => line);
const hugeicon = (name) => quoted(readFileSync("src/day/parts/hugeicons.ts", "utf8").match(new RegExp(`^  ${name}: \\[(.+)\\],$`, "m"))[1]);
/** `trim` cuts the empty edge, as `Drawing` does. */
async function forEmail(file, lines, colour, { size = 20, width = 1.5, trim = 0 } = {}) {
  const side = 24 - 2 * trim;
  const paths = lines.map((line) => `<path d="${line}"/>`).join("");
  await sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${trim} ${trim} ${side} ${side}" width="${size * 3}" height="${size * 3}"><g fill="none" stroke="${colour}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round">${paths}</g></svg>`)).png({ compressionLevel: 9 }).toFile(`public/icons/email-${file}.png`);
}
await forEmail("home", quoted(readFileSync("src/day/parts/house.ts", "utf8")), token("k", css.slice(css.indexOf(".c-home {"))));
await forEmail("stool", [readFileSync("src/day/stool/stoolIcons.tsx", "utf8").match(/StoolIcon = [^]*?<path d="([^"]+)"/)[1]], token("ink"), { trim: 1.5, width: (1.25 * 21) / 20 });
await forEmail("workout", hugeicon("workout"), token("ink"));
await forEmail("routines", hugeicon("routines"), token("ink"));
await forEmail("symptoms", hugeicon("symptoms"), token("ink"));
await forEmail("feelings", hugeicon("feelings"), token("ink"));
await forEmail("meals", hugeicon("meals"), token("ink"));
await forEmail("supplements", hugeicon("supplements"), token("ink"));
await forEmail("up", hugeicon("up"), token("more"), { size: 16 });
await forEmail("down", hugeicon("down"), token("less"), { size: 16 });
const [nameBox, nameShape] = quoted(readFileSync("src/day/parts/nameShape.ts", "utf8"));
await sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${nameBox}" width="276" height="72"><path fill="${token("name")}" d="${nameShape}"/></svg>`)).png({ compressionLevel: 9 }).toFile("public/icons/email-name.png");
await (await square(96, 1, CLEAR)).toFile("src/app/icon.png");
await (await square(180, 0.78, WHITE)).removeAlpha().toFile("public/apple-touch-icon.png");
for (const size of [192, 512]) {
  await (await square(size, 0.78, WHITE)).removeAlpha().toFile(`public/icons/icon-${size}.png`);
  await (await square(size, 0.66, WHITE)).removeAlpha().toFile(`public/icons/maskable-icon-${size}.png`);
}
