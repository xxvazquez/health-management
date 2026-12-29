// Writes src/day/parts/morePictures.ts, the pictures for tasks that Lucide
// doesn't have. To add one, edit the list and run
// NODE_USE_ENV_PROXY=1 node scripts/pictures.mjs
import { writeFileSync } from "node:fs";

/** Where each set is kept, and the names used from it. */
const USED = {
  hugeicons: ["1.2.37", ["tongue", "dental-tooth", "vacuum-cleaner", "oven", "sink-02", "pillow", "office-chair", "cabinet-01", "bbq-grill", "cleaning-bucket", "workout-stretching"]],
  tabler: ["1.2.55", ["window"]],
  "lucide-lab": ["1.2.3", ["dishwasher"]],
};

const lines = [];
for (const [set, [version, names]] of Object.entries(USED)) {
  const answer = await fetch(`https://unpkg.com/@iconify-json/${set}@${version}/icons.json`);
  if (!answer.ok) throw new Error(`${set}: ${answer.status}`);
  const { icons } = await answer.json();
  for (const name of names) {
    // Only the shapes: how thick a line is comes from where the picture stands.
    const shapes = [...icons[name].body.matchAll(/<(path|circle|rect)\b([^>]*)>/g)].map(([, tag, words]) => [
      tag,
      Object.fromEntries([...words.matchAll(/([\w-]+)="([^"]*)"/g)].filter(([, word]) => !/^(fill|stroke)/.test(word)).map(([, word, value]) => [word, value])),
    ]);
    if (!shapes.length) throw new Error(`${name} has no shapes`);
    lines.push(`  "${set}:${name}": ${JSON.stringify(shapes)},\n`);
  }
}
writeFileSync(
  "src/day/parts/morePictures.ts",
  `// Written by scripts/pictures.mjs. Pictures by Hugeicons (MIT), Tabler (MIT) and Lucide Lab (ISC), in public/licenses.txt.\nimport type { IconNode } from "./pictures";\n\n/** Lines on a square of 24, by the name a task keeps. */\nexport const MORE: Record<string, IconNode> = {\n${lines.join("")}};\n`,
);
console.log(`${lines.length} pictures`);
