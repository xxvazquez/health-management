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
// The logo at the top of an email. Email apps keep a picture by its name, so a
// different one needs a new name. Four times as large as it is shown, for sharp screens.
await sharp(mark).resize({ width: 120, height: 96, fit: "contain", background: CLEAR }).png({ compressionLevel: 9 }).toFile("public/icons/email-mark.png");
// The house in the header of its card, as in the app, in the colour of that area.
const house = readFileSync("src/day/parts/house.ts", "utf8").match(/"[^"]+"/g).map((line) => `<path d=${line}/>`).join("");
const css = readFileSync("src/day/styles/day.css", "utf8");
const [, soft, mauve] = css.match(/\.c-home \{ --s: (#\w+); --k: (#\w+)/);
await sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="60" height="60"><g fill="none" stroke="${mauve}" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">${house}</g></svg>`)).png({ compressionLevel: 9 }).toFile("public/icons/email-home.png");
// The waves of the emails: an email app can't cut them out of the picture or fade
// them, as src/day/styles/waves.css does. Each is twice as large as it is shown.
const place = css.match(/--place: (#\w+)/)[1];
const waves = `data:image/png;base64,${(await sharp("public/background.webp").png().toBuffer()).toString("base64")}`;
const channels = (color) => color.slice(1).match(/../g).map((one) => parseInt(one, 16));
const mix = (a, share, b) => `rgb(${channels(a).map((one, i) => Math.round(one * share + channels(b)[i] * (1 - share)))})`;
const stop = (at, color, opacity = 1) => `<stop offset="${at}" stop-color="${color}" stop-opacity="${opacity}"/>`;
const fill = (color) => `<rect width="100%" height="100%" fill="${color}"/>`;
const mask = `<mask id="mask">${fill("url(#fade)")}</mask>`;
const MASKED = 'mask="url(#mask)"';
const CARD = 408;
/** The picture as wide as `wide`, moved up by `y`, and by `x`, in a piece of its own size. */
const piece = (width, height, wide, x, y, { defs, under = "", over = "", how = "" }) =>
  sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${width * 2}" height="${height * 2}" viewBox="0 0 ${width} ${height}"><defs>${defs}</defs>${under}<g ${how}><image xlink:href="${waves}" x="${x}" y="${-y}" width="${wide}" height="${(wide * 2) / 3}"/></g>${over}</svg>`), { unlimited: true });
const jpeg = { quality: 90, chromaSubsampling: "4:4:4" };
await piece(CARD, 56, 520, -69, 203, { defs: `<linearGradient id="veil">${stop(0.25, place)}${stop(0.75, place, 0.4)}</linearGradient>`, under: fill(place), over: fill("url(#veil)") }).flatten().jpeg(jpeg).toFile("public/icons/email-top.jpg");
await piece(CARD, 44, 520, -69, 254, { defs: `<linearGradient id="ground">${stop(0.35, mix(soft, 0.88, mauve))}${stop(1, mix(soft, 0.96, mauve))}</linearGradient><linearGradient id="fade">${stop(0.25, WHITE, 0)}${stop(0.75, WHITE, 0.6)}</linearGradient>${mask}`, under: fill("url(#ground)"), how: MASKED }).flatten().jpeg(jpeg).toFile("public/icons/email-home-top.jpg");
await piece(780, 230, 780, 0, 290, { defs: `<linearGradient id="fade" x2="0" y2="1">${stop(0, WHITE, 0)}${stop(0.6, WHITE)}</linearGradient>${mask}`, how: MASKED }).webp({ quality: 80 }).toFile("public/icons/email-end.webp");
await sharp("public/dots.svg", { density: 160 }).resize(220).png({ palette: true }).toFile("public/icons/email-dots.png");
await (await square(96, 1, CLEAR)).toFile("src/app/icon.png");
await (await square(180, 0.78, WHITE)).removeAlpha().toFile("public/apple-touch-icon.png");
for (const size of [192, 512]) {
  await (await square(size, 0.78, WHITE)).removeAlpha().toFile(`public/icons/icon-${size}.png`);
  await (await square(size, 0.66, WHITE)).removeAlpha().toFile(`public/icons/maskable-icon-${size}.png`);
}
