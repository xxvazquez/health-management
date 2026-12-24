// Writes src/day/parts/phosphor.ts, the icons Day uses, from Phosphor
// (phosphoricons.com). To add or change one, edit the list and run
// node scripts/phosphor.mjs
import { writeFileSync } from "node:fs";

const FROM = "https://unpkg.com/@phosphor-icons/core@2.1.1";

/** What it is for, and its name at Phosphor. A name ends in -fill or -duotone for that style. */
const USED = {
  back: "caret-left",
  next: "caret-right",
  plus: "plus",
  close: "x",
  bin: "trash",
  pencil: "pencil-simple",
  sort: "sort-ascending",
  grip: "equals",
  edit: "sliders-horizontal",
  calendar: "calendar-dots",
  clock: "clock",
  waiting: "cloud-arrow-up",
  symptoms: "thermometer-simple",
  records: "database",
  help: "question",
  hold: "hand-tap",
  beside: "columns",
  night: "moon",
  hidden: "eye-slash",
  devices: "devices",
  password: "key",
  look: "eye",
  pellets: "circles-three",
  pieces: "log",
  size: "ruler",
  colour: "palette",
  paper: "toilet-paper",
  timer: "timer",
  note: "note",
  own: "tag",
  cramps: "hand-fist",
  stab: "lightning",
  pressure: "gauge",
  blood: "drop-fill",
  burning: "fire",
  unfinished: "hourglass-medium",
  mucus: "drop-half-bottom",
  tense: "arrows-in-line-vertical",
  urgent: "person-simple-run",
  food: "carrot",
  gas: "wind",
  smelly: "smiley-x-eyes",
  sticky: "magnet-straight",
  straining: "barbell",
  floats: "sailboat",
  partly: "person-simple-swim",
  clean: "sparkle",
  dirty: "toilet-paper-duotone",
  dirtiest: "toilet-paper-fill",
  water: "shower",
  soap: "hand-soap",
  wipes: "towel",
  ball: "circle-fill",
};

const read = async (path) => {
  const answer = await fetch(`${FROM}/${path}`);
  if (!answer.ok) throw new Error(`${path}: ${answer.status}`);
  return answer.text();
};
const lines = await Promise.all(
  Object.entries(USED).map(async ([use, name]) => {
    const style = name.match(/-(fill|duotone)$/)?.[1] ?? "regular";
    const svg = await read(`assets/${style}/${name}.svg`);
    const paths = [...svg.matchAll(/ d="([^"]+)"/g)].map(([, d]) => d);
    if (!paths.length || /<(circle|rect|line|polyline|ellipse)/.test(svg)) throw new Error(`${name} isn't made of paths alone`);
    return `  // ${name}\n  ${use}: ${JSON.stringify(paths)},\n`;
  }),
);
writeFileSync(
  "src/day/parts/phosphor.ts",
  `// Written by scripts/phosphor.mjs. Icons by Phosphor, MIT licence, in public/licenses.txt.\n\n/** The shapes of an icon, on a square of 256. Of two, the first is a paler fill. */\nexport const PHOSPHOR = {\n${lines.join("")}} as const satisfies Record<string, readonly string[]>;\n`,
);
writeFileSync("src/day/parts/phosphor-LICENSE.txt", await read("LICENSE"));
console.log(`${lines.length} icons`);
