// Writes src/day/parts/phosphor.ts, the icons Day uses, from Phosphor
// (phosphoricons.com). To add or change one, edit the list and run
// node scripts/phosphor.mjs
import { writeFileSync } from "node:fs";

const FROM = "https://unpkg.com/@phosphor-icons/core@2.1.1";

/** What it is for, and its name at Phosphor. A name ends in -fill for that style. */
const USED = {
  back: "caret-left",
  next: "caret-right",
  choose: "caret-up-down",
  latest: "arrow-line-right",
  plus: "plus",
  done: "check",
  allTicked: "check-circle",
  someTicked: "minus-circle",
  noneTicked: "circle",
  bin: "trash",
  archive: "archive",
  restore: "arrow-counter-clockwise",
  pencil: "pencil-simple",
  sort: "sort-ascending",
  grip: "equals",
  edit: "sliders-horizontal",
  calendar: "calendar-dots",
  clock: "clock",
  attention: "warning-circle",
  waiting: "cloud-arrow-up",
  warning: "warning-circle",
  symptoms: "thermometer-simple",
  records: "database",
  help: "question",
  hold: "hand-tap",
  beside: "columns",
  night: "moon",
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
  blood: "drop",
  burning: "fire",
  urgent: "person-simple-run",
  food: "carrot",
  gas: "wind",
  smelly: "smiley-x-eyes",
  sticky: "magnet-straight",
  straining: "hand-fist",
  workout: "barbell",
  trends: "chart-line-up",
  email: "envelope-simple",
  floats: "sailboat",
  partly: "person-simple-swim",
  clean: "sparkle",
  water: "shower",
  soap: "hand-soap",
  wipes: "towel",
  ball: "circle-fill",
  routines: "list-checks",
  print: "printer",
  onPaper: "clipboard-text",
  walk: "person-simple-walk",
  steps: "footprints",
  cycle: "person-simple-bike",
  hike: "person-simple-hike",
  yoga: "person-simple-tai-chi",
  diary: "notebook",
};

const read = async (path) => {
  const answer = await fetch(`${FROM}/${path}`);
  if (!answer.ok) throw new Error(`${path}: ${answer.status}`);
  return answer.text();
};
const lines = await Promise.all(
  Object.entries(USED).map(async ([use, name]) => {
    const style = name.match(/-(fill)$/)?.[1] ?? "regular";
    const svg = await read(`assets/${style}/${name}.svg`);
    const paths = [...svg.matchAll(/ d="([^"]+)"/g)].map(([, d]) => d);
    if (!paths.length || /<(circle|rect|line|polyline|ellipse)/.test(svg)) throw new Error(`${name} isn't made of paths alone`);
    return `  // ${name}\n  ${use}: ${JSON.stringify(paths)},\n`;
  }),
);
writeFileSync(
  "src/day/parts/phosphor.ts",
  `// Written by scripts/phosphor.mjs. Icons by Phosphor, MIT licence, in public/licenses.txt.\n\n/** The shapes of an icon, on a square of 256. */\nexport const PHOSPHOR = {\n${lines.join("")}} as const satisfies Record<string, readonly string[]>;\n`,
);
writeFileSync("src/day/parts/phosphor-LICENSE.txt", await read("LICENSE"));
console.log(`${lines.length} icons`);
