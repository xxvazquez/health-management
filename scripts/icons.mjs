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
// The top of an email: the picture of the sign-in page with the logo and the
// name on it, ending in a wave. One picture, because an email app can't lay
// one over another, and a jpeg, because some can't show a webp.
const WIDTH = 1120;
const HEIGHT = 500;
const drawn = (svg) => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" ${svg}</svg>`);
const [nameBox, nameShape] = readFileSync("src/day/parts/nameShape.ts", "utf8").match(/"[^"]+"/g).map((one) => one.slice(1, -1));
const styles = readFileSync("src/day/styles/day.css", "utf8");
const token = (name) => styles.match(new RegExp(`--${name}: (#\\w+)`))[1];
await sharp("public/background.webp")
  .resize({ width: WIDTH })
  .extract({ left: 0, top: 747 - HEIGHT, width: WIDTH, height: HEIGHT })
  .composite([
    { input: await sharp(mark).resize({ width: 150 }).toBuffer(), left: (WIDTH - 150) / 2, top: 36 },
    { input: drawn(`viewBox="${nameBox}" width="136" height="36"><path fill="${token("name")}" d="${nameShape}"/>`), left: (WIDTH - 136) / 2, top: 168 },
    { input: drawn(`width="${WIDTH}" height="${HEIGHT}"><path fill="#fff" d="M0 440C180 500 330 500 520 462S900 400 1120 470V500H0Z"/>`), left: 0, top: 0 },
  ])
  .flatten({ background: WHITE })
  .jpeg({ quality: 86 })
  .toFile("public/icons/email-top.jpg");
// The leaf before each thing an email is about.
await sharp(drawn(`viewBox="0 0 20 20" width="60" height="60"><path fill="${token("tap")}" fill-opacity=".45" d="M3 17C2 8 8 3 17 3C17.500 12 12 18 3 17Z"/><path fill="${token("tap")}" fill-opacity=".35" d="M3 17C12 18 17.500 12 17 3Z"/>`)).png({ compressionLevel: 9 }).toFile("public/icons/email-leaf.png");
await (await square(96, 1, CLEAR)).toFile("src/app/icon.png");
await (await square(180, 0.78, WHITE)).removeAlpha().toFile("public/apple-touch-icon.png");
for (const size of [192, 512]) {
  await (await square(size, 0.78, WHITE)).removeAlpha().toFile(`public/icons/icon-${size}.png`);
  await (await square(size, 0.66, WHITE)).removeAlpha().toFile(`public/icons/maskable-icon-${size}.png`);
}
// Android draws a notification's badge from its shape alone.
const shape = await (await square(96, 0.92, CLEAR)).ensureAlpha().extractChannel("alpha").toBuffer();
await sharp({ create: { width: 96, height: 96, channels: 3, background: WHITE } }).joinChannel(shape).png().toFile("public/icons/badge-96.png");
