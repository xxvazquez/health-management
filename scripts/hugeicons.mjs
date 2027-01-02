// Writes src/day/parts/hugeicons.ts, the icons Day uses, from Hugeicons
// (hugeicons.com). To add or change one, edit the list and run
// NODE_USE_ENV_PROXY=1 node scripts/hugeicons.mjs
import { writeFileSync } from "node:fs";

const FROM = "https://unpkg.com/@iconify-json/hugeicons@1.2.37/icons.json";

/** What it is for, and its name at Hugeicons. */
const USED = {
  back: "arrow-left-01",
  next: "arrow-right-01",
  choose: "unfold-more",
  up: "arrow-up-02",
  down: "arrow-down-02",
  plus: "plus-sign",
  minus: "minus-sign",
  done: "tick-02",
  bin: "delete-02",
  archive: "archive",
  restore: "undo",
  pencil: "edit-03",
  sort: "sort-by-down-02",
  grip: "menu-09",
  edit: "filter-horizontal",
  week: "layout-3-column",
  expand: "arrow-expand-01",
  shrink: "arrow-shrink-02",
  calendar: "calendar-03",
  clock: "clock-01",
  attention: "alert-circle",
  waiting: "cloud-upload",
  warning: "alert-circle",
  symptoms: "temperature",
  feelings: "relieved-01",
  mood: "smile",
  energy: "flash",
  pressure: "blood-pressure",
  journal: "notebook-02",
  list: "left-to-right-list-bullet",
  lock: "square-lock-02",
  records: "database",
  help: "help-circle",
  hold: "tap-01",
  night: "moon-02",
  devices: "laptop-phone-sync",
  password: "key-01",
  look: "view",
  size: "ruler",
  colour: "paint-board",
  paper: "tissue-paper",
  timer: "stop-watch",
  note: "note-01",
  own: "tag-01",
  blood: "droplet",
  burning: "fire",
  urgent: "workout-run",
  food: "carrot",
  gas: "fast-wind",
  smelly: "sad-dizzy",
  sticky: "magnet",
  straining: "hand-fist",
  workout: "dumbbell-01",
  trends: "chart-line-data-01",
  email: "mail-01",
  floats: "sailboat-coastal",
  partly: "swimming",
  clean: "sparkles",
  water: "shower-head",
  soap: "body-soap",
  wipes: "towels",
  routines: "check-list",
  heading: "heading",
  supplements: "medicine-02",
  meals: "spoon-and-fork",
  print: "printer",
  onPaper: "task-01",
  walk: "walking",
  steps: "footprints",
  cycle: "bicycle-01",
  hike: "hiking",
  yoga: "yoga-01",
  squat: "workout-squats",
  bench: "equipment-bench-press",
  overhead: "equipment-weightlifting",
  bar: "equipment-gym-03",
  rowing: "kayak",
  chat: "bubble-chat",
  bell: "notification-01",
  heart: "favourite",
  star: "star",
  send: "sent",
  reply: "arrow-turn-backward",
  copy: "copy-01",
  close: "cancel-01",
};

const answer = await fetch(FROM);
if (!answer.ok) throw new Error(`Hugeicons: ${answer.status}`);
const { icons } = await answer.json();
/** Every shape as a path. */
const pathOf = (tag, words) => {
  const at = (name) => Number(words.match(new RegExp(`\\b${name}="([^"]+)"`))?.[1] ?? 0);
  if (tag === "path") return words.match(/\bd="([^"]+)"/)[1];
  if (tag === "circle" || tag === "ellipse") {
    const [x, y] = tag === "circle" ? [at("r"), at("r")] : [at("rx"), at("ry")];
    return `M${at("cx") - x} ${at("cy")}a${x} ${y} 0 1 0 ${2 * x} 0a${x} ${y} 0 1 0 ${-2 * x} 0`;
  }
  throw new Error(`${tag} isn't a path, a circle or an ellipse`);
};
const lines = Object.entries(USED).map(([use, name]) => {
  if (!icons[name]) throw new Error(`There is no ${name}`);
  const paths = [...icons[name].body.matchAll(/<(path|circle|rect|line|polyline|ellipse)\b([^>]*)>/g)].map(([, tag, words]) => pathOf(tag, words));
  return `  // ${name}\n  ${use}: ${JSON.stringify(paths)},\n`;
});
writeFileSync(
  "src/day/parts/hugeicons.ts",
  `// Written by scripts/hugeicons.mjs. Icons by Hugeicons, MIT licence, in public/licenses.txt.\n\n/** The lines of an icon, on a square of 24. */\nexport const HUGEICONS = {\n${lines.join("")}} as const satisfies Record<string, readonly string[]>;\n`,
);
console.log(`${lines.length} icons`);
