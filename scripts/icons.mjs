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
// The top of an email: the logo with the name beside it, three times as large
// as it is shown, for sharp screens.
const [nameBox, nameShape] = readFileSync("src/day/parts/nameShape.ts", "utf8").match(/"[^"]+"/g).map((one) => one.slice(1, -1));
const green = readFileSync("src/day/styles/day.css", "utf8").match(/--name: (#\w+)/)[1];
const name = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${nameBox}" width="204" height="54"><path fill="${green}" d="${nameShape}"/></svg>`;
await sharp({ create: { width: 354, height: 96, channels: 4, background: CLEAR } })
  .composite([
    { input: await sharp(mark).resize({ width: 120, height: 96, fit: "contain", background: CLEAR }).toBuffer(), left: 0, top: 0 },
    { input: Buffer.from(name), left: 150, top: 26 },
  ])
  .png({ compressionLevel: 9 })
  .toFile("public/icons/email-head.png");
// The house in the header of its card, as in the app, in the colour of that area.
const [, house] = readFileSync("src/day/parts/phosphor.ts", "utf8").match(/  home: \["([^"]+)"/);
const mauve = readFileSync("src/day/styles/day.css", "utf8").match(/\.c-home \{[^}]*--k: (#\w+)/)[1];
await sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" width="60" height="60"><path fill="${mauve}" d="${house}"/></svg>`)).png({ compressionLevel: 9 }).toFile("public/icons/email-home.png");
await (await square(96, 1, CLEAR)).toFile("src/app/icon.png");
await (await square(180, 0.78, WHITE)).removeAlpha().toFile("public/apple-touch-icon.png");
for (const size of [192, 512]) {
  await (await square(size, 0.78, WHITE)).removeAlpha().toFile(`public/icons/icon-${size}.png`);
  await (await square(size, 0.66, WHITE)).removeAlpha().toFile(`public/icons/maskable-icon-${size}.png`);
}
// Android draws a notification's badge from its shape alone.
const shape = await (await square(96, 0.92, CLEAR)).ensureAlpha().extractChannel("alpha").toBuffer();
await sharp({ create: { width: 96, height: 96, channels: 3, background: WHITE } }).joinChannel(shape).png().toFile("public/icons/badge-96.png");
