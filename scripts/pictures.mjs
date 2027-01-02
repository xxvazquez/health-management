// Writes src/day/parts/morePictures.ts, the pictures for tasks that Lucide
// doesn't have, src/day/symptoms/symptomPictures.ts and src/day/meals/foodPictures.ts. To add one, edit the list and run
// NODE_USE_ENV_PROXY=1 node scripts/pictures.mjs
import { writeFileSync } from "node:fs";

/** Where each set is kept, and the names used from it. */
const USED = {
  hugeicons: ["1.2.37", ["tongue", "dental-tooth", "vacuum-cleaner", "oven", "sink-02", "pillow", "office-chair", "cabinet-01", "bbq-grill", "cleaning-bucket", "workout-stretching"]],
  tabler: ["1.2.55", ["window"]],
  "lucide-lab": ["1.2.3", ["dishwasher"]],
};

/** For symptoms, from UIX Icons. */
const SYMPTOMS = { uix: ["1.2.0", ["headache", "head-bandage", "migraine", "throat", "heartburn", "stomach-ache", "belly-pad", "bloating", "appetite-loss", "bad-odor", "uterus", "sore-throat", "cough", "dizziness", "mood-tired", "fatigue", "sleepy", "insomnia", "anxiety-symptom", "stress-symptom", "low-mood", "broken-nail", "toes", "neck-pain", "back-pain", "spine-curve", "joint-pain", "shoulder-pain", "chest-pain", "nerve-pain", "toothache", "head-battery-low", "head-tangle", "brain-fog", "dry-mouth", "thirst", "vomiting", "fever", "pain-face", "accuracy-target", "mood-calm", "mood-motivated", "mood-lonely", "mood-scale"]] };

/** For ingredients and meals. */
const FOODS = { hugeicons: ["1.2.37", ["egg-fried", "sandwich", "soup", "apple", "avocado", "banana", "bean", "bread-01", "broccoli", "carrot", "cheese", "cherry", "chocolate", "citrus", "corn", "croissant", "eggs", "fish-food", "glass-water", "grapes", "honey-01", "leafy-green", "milk-carton", "mushroom", "noodles", "nut", "orange", "organic-food", "pepper", "pumpkin", "rice-bowl-01", "watermelon", "wheat", "yogurt", "cookie", "coffee-01", "spoon-and-fork"]] };

/** Each picture as a line of a file. Only the shapes, and which are filled: how thick a line is comes from where the picture stands. */
async function linesOf(used) {
  const lines = [];
  for (const [set, [version, names]] of Object.entries(used)) {
    const answer = await fetch(`https://unpkg.com/@iconify-json/${set}@${version}/icons.json`);
    if (!answer.ok) throw new Error(`${set}: ${answer.status}`);
    const { icons } = await answer.json();
    for (const name of names) {
      const shapes = [...icons[name].body.matchAll(/<(path|circle|rect|ellipse|line)\b([^>]*)>/g)].map(([, tag, words]) => [
        tag,
        Object.fromEntries([...words.matchAll(/([\w-]+)="([^"]*)"/g)].filter(([, word, value]) => !/^(fill|stroke)/.test(word) || (word === "fill" && value !== "none")).map(([, word, value]) => [word, value])),
      ]);
      if (!shapes.length) throw new Error(`${name} has no shapes`);
      lines.push(`  "${set}:${name}": ${JSON.stringify(shapes)},\n`);
    }
  }
  return lines;
}
const lines = await linesOf(USED);
writeFileSync(
  "src/day/parts/morePictures.ts",
  `// Written by scripts/pictures.mjs. Pictures by Hugeicons (MIT), Tabler (MIT) and Lucide Lab (ISC), in public/licenses.txt.\nimport type { IconNode } from "./pictures";\n\n/** Lines on a square of 24, by the name a task keeps. */\nexport const MORE: Record<string, IconNode> = {\n${lines.join("")}};\n`,
);
const symptoms = await linesOf(SYMPTOMS);
writeFileSync(
  "src/day/symptoms/symptomPictures.ts",
  `// Written by scripts/pictures.mjs. Pictures by UIX Icons (MIT), in public/licenses.txt.\nimport type { IconNode } from "../parts/pictures";\n\n/** Lines on a square of 24, by what they show. */\nexport const SYMPTOMS = {\n${symptoms.join("").replaceAll('"uix:', '"')}} satisfies Record<string, IconNode>;\n`,
);
const foods = await linesOf(FOODS);
writeFileSync(
  "src/day/meals/foodPictures.ts",
  `// Written by scripts/pictures.mjs. Pictures by Hugeicons (MIT), in public/licenses.txt.\nimport type { IconNode } from "../parts/pictures";\n\n/** Lines on a square of 24, by what they show. */\nexport const FOODS = {\n${foods.join("").replaceAll('"hugeicons:', '"')}} satisfies Record<string, IconNode>;\n`,
);
console.log(`${lines.length + symptoms.length + foods.length} pictures`);
