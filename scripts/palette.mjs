// Draws docs/images/palette.svg from the colours in day.css: node scripts/palette.mjs
import { readFileSync, writeFileSync } from "node:fs";
import sharp from "sharp";

const css = readFileSync("src/day/styles/day.css", "utf8");
const token = (name) => css.match(new RegExp(`--${name}: (#\\w+)`))[1];
const area = (name) => {
  const [, s, k, gain] = css.match(new RegExp(`\\.c-${name} \\{ --s: ([^;]+); --k: ([^;]+);(?: --gain: (#\\w+))?`));
  const colour = (value) => (value.startsWith("#") ? value : token(value.slice("var(--".length, -1)));
  return { s: colour(s), k: colour(k), gain };
};

const WIDTH = 960;
const SIDE = 40;
const GAP = 16;
const INNER = WIDTH - 2 * SIDE;
const ink = token("ink");
const quiet = token("ink2");
const parts = [];
let y = SIDE;

const text = (x, at, words, size = 13, fill = ink) => parts.push(`<text x="${x}" y="${at}" font-size="${size}" fill="${fill}">${words}</text>`);
const box = (x, at, w, h, fill, more = "") => parts.push(`<rect x="${x}" y="${at}" width="${w}" height="${h}" fill="${fill}" ${more}/>`);
const card = (x, at, w, h) => box(x, at, w, h, token("card"), `rx="16" stroke="${token("line")}"`);
/** The upper part of a card in one colour, with the corners of the card. */
const cover = (x, at, w, h, fill) => parts.push(`<path d="M${x} ${at + h}v${16 - h}a16 16 0 0 1 16-16h${w - 32}a16 16 0 0 1 16 16v${h - 16}z" fill="${fill}"/>`);

function heading(title, note) {
  text(SIDE, y + 18, title, 18);
  text(SIDE, y + 38, note, 13, quiet);
  y += 54;
}

/** A row of cards, each with a large colour, its name, its code and what it is for. */
function swatches(list) {
  const w = (INNER - GAP * (list.length - 1)) / list.length;
  list.forEach(([name, colour, use, code = colour], i) => {
    const x = SIDE + i * (w + GAP);
    card(x, y, w, 158);
    cover(x, y, w, 76, colour);
    text(x + 14, y + 100, name, 15);
    text(x + 14, y + 121, code, 13);
    text(x + 14, y + 141, use, 12, quiet);
  });
  y += 158 + 36;
}

const logo = (await sharp("public/logo.webp").resize({ width: 256 }).png({ compressionLevel: 9 }).toBuffer()).toString("base64");
parts.push(`<image x="${SIDE}" y="${y}" width="128" height="96" href="data:image/png;base64,${logo}"/>`);
text(SIDE + 156, y + 44, "The colours of Lauva", 24);
text(SIDE + 156, y + 70, "Soft and muted. Each area has one colour of its own.", 15, quiet);
y += 132;

heading("Areas", "The large colour is the header. Below it: the icons, and the line of a graph.");
{
  const list = [["Stool", "stool", "Taupe"], ["Symptoms", "symptoms", "Lilac blue"], ["Feelings", "feelings", "Soft pink"], ["Journal", "journal", "Cream"], ["Blood pressure", "pressure", "Sage"], ["Workout", "workout", "Light blue"], ["Meals", "meals", "Misty green"], ["Supplements", "supplements", "Misty teal"], ["Routines", "routines", "Warm grey"], ["Our home", "home", "Sea green"], ["Messages", "messages", "Mauve"]];
  const w = (INNER - GAP * 3) / 4;
  list.forEach(([name, key, words], i) => {
    const x = SIDE + (i % 4) * (w + GAP);
    if (i && i % 4 === 0) y += 232 + GAP;
    const { s, k, gain } = area(key);
    card(x, y, w, 232);
    cover(x, y, w, 100, s);
    text(x + 14, y + 126, name, 18);
    text(x + 14, y + 148, `${words} · ${s}`, 13);
    // Messages has no graph.
    [["Icons", k], ...(gain ? [["Graph", gain]] : [])].forEach(([what, colour], row) => {
      const at = y + 164 + row * 30;
      box(x + 14, at, 22, 22, colour, `rx="6"`);
      text(x + 46, at + 16, what, 13, quiet);
      text(x + w - 72, at + 16, colour, 13);
    });
  });
  y += 232 + 36;
}

heading("Stool", "One colour for each side of the scale, and the period.");
swatches([["Hard", token("hard"), "Types on the hard side"], ["Normal", token("usual"), "Types in the middle"], ["Loose", token("loose"), "Types on the loose side"], ["Period", token("period"), "Days of the period"]]);

heading("Blood pressure", "Only what is low or high has a colour.");
swatches([["Low", token("low"), "Under 90 or under 60"], ["High", token("high"), "From 130 or from 80"], ["Normal", token("days"), "Everything between"]]);

heading("People", "Who did a task at home.");
{
  const me = token("me");
  const partner = token("partner");
  parts.push(`<linearGradient id="both" x2="1" y2="0"><stop offset=".5" stop-color="${me}"/><stop offset=".5" stop-color="${partner}"/></linearGradient>`);
  swatches([["Me", me, "What I did"], ["My partner", partner, "What my partner did"], ["Together", "url(#both)", "Half of each", "Both colours"]]);
}

heading("The app itself", "Everything that belongs to no area.");
swatches([["Page", token("sky"), "Behind everything"], ["Card", token("card"), "Every card"], ["Top of a page", token("place"), "Its title and week"], ["App", token("app"), "Main button, Settings"], ["Line", token("line"), "Between two rows"]]);

heading("Workout", "The arrow beside a weight.");
swatches([["More", token("more"), "More than the time before"], ["Less", token("less"), "Less than the time before"]]);

heading("Text and warnings", "Red only means today, late, wrong or lost.");
swatches([["Text", ink, "And all to tap"], ["Quiet text", quiet, "Dates and notes"], ["Today", token("now"), "In week and calendar"], ["Wrong", token("bad"), "Words of a warning"], ["Delete", token("bad-soft"), "Its button"]]);

writeFileSync("docs/images/palette.svg", `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${WIDTH} ${y}" width="${WIDTH}" height="${y}" font-family="Inter, -apple-system, 'Segoe UI', Roboto, sans-serif">
<rect width="${WIDTH}" height="${y}" rx="24" fill="${token("sky")}"/>
${parts.join("\n")}
</svg>
`);
