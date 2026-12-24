import type { Change } from "@/data/store";
import type { Row } from "@/data/tables";
import { FITS_BESIDE, type Arrangeable } from "../parts/layout";
import { inOrderOf, saveOrder } from "../parts/preferences";
import { BUILT_IN, listOf, orderName, PELLETS, PIECES, SIZES, SWATCHES, TIMES, shown, type Choice, type Kind, type Stool } from "./stool";

/** What can be arranged on the stool sheet. The types always come first. */
export const SECTIONS = {
  symptom: "Symptoms",
  how: "Characteristics",
  pellets: "Pellets",
  pieces: "Pieces",
  size: "Size",
  colour: "Colour",
  paper: "Paper",
  washed: "Cleaned with",
  time: "Time on toilet",
  note: "Note",
} as const;
export type Section = keyof typeof SECTIONS;
export const STOOL_SHEET: Arrangeable<Section> = { name: "stoolSheet", sections: SECTIONS, beside: [["pieces", "size"]], folded: ["symptom"] };

/** Sections whose choices are the person's own to add and remove. */
export const OWN = { symptom: ["symptom"], how: ["characteristic", "floatation"], paper: ["paper"], washed: ["washed"] } as const satisfies Partial<Record<Section, readonly Kind[]>>;
export type OwnSection = keyof typeof OWN;
export const isOwn = (section: Section): section is OwnSection => section in OWN;

/** Sections whose choices are records. Colours are too, but can only be switched off. */
const LISTS = { ...OWN, colour: ["color"] } as const satisfies Partial<Record<Section, readonly Kind[]>>;
export type ListSection = keyof typeof LISTS;
export const isList = (section: Section): section is ListSection => section in LISTS;

/** Sections on a scale. Their choices can be left out, never added or moved,
 * so that every record keeps its place on the same scale. */
export const FIXED = { pellets: PELLETS, pieces: PIECES, size: SIZES, time: TIMES } as const satisfies Partial<Record<Section, readonly string[]>>;
export type FixedSection = keyof typeof FIXED;
export const isFixed = (section: Section): section is FixedSection => section in FIXED;

/** Every choice of a section in the person's order, those switched off included. */
export function choicesOf(section: ListSection, options: Row[], preferences: Row | undefined): Choice[] {
  const all = (LISTS[section] as readonly Kind[]).flatMap((kind) => listOf(kind, options, preferences));
  return inOrderOf(preferences, orderName(section), all, (choice) => choice.id);
}

const same = (a: Choice, b: Choice) => a.kind === b.kind && a.label === b.label;

/** Saves a section's choices as given. The built-in list becomes records of
 * the person's own with the first change. */
export function saveChoices(section: ListSection, next: Choice[], options: Row[], preferences: Row | undefined): Change[] {
  const now = choicesOf(section, options, preferences);
  const mine = next.map((choice) => ({ ...choice, id: choice.id ?? crypto.randomUUID() }));
  const changes: Change[] = mine.flatMap((choice, i): Change[] => {
    if (next[i].id === null) return [{ table: "stool_options", row: { id: choice.id, kind: choice.kind, label: choice.label, swatch: choice.kind === "color" ? (SWATCHES[choice.label] ?? null) : null, sort_order: i, is_archived: !choice.on } }];
    const before = now.find((other) => same(other, choice));
    return before?.on === choice.on ? [] : [{ table: "stool_options", edit: { id: choice.id, is_archived: !choice.on } }];
  });
  for (const gone of now) if (gone.id && !next.some((choice) => same(choice, gone))) changes.push({ table: "stool_options", remove: { id: gone.id } });
  const moved = next.length !== now.length || next.some((choice, i) => !same(choice, now[i]));
  if (moved) changes.push(saveOrder(preferences, orderName(section), mine.map((choice) => choice.id)));
  return changes;
}

const tidy = (word: string) => word.trim().replace(/\s+/g, " ");
const sameWord = (a: string, b: string) => tidy(a).toLowerCase() === tidy(b).toLowerCase();

/** Kept in one column of a stool, so a word can only be in one of them. */
const SHARE_A_COLUMN: Partial<Record<OwnSection, OwnSection>> = { paper: "washed", washed: "paper" };
/** The other section that has this word already. */
export function heldBy(section: OwnSection, word: string, options: Row[], preferences: Row | undefined): OwnSection | null {
  const other = SHARE_A_COLUMN[section];
  return other && choicesOf(other, options, preferences).some((choice) => sameWord(choice.label, word)) ? other : null;
}

/** Adds a word, or switches it back on. Null when it is there already. */
export function withWord(section: OwnSection, choices: Choice[], word: string): Choice[] | null {
  const label = tidy(word);
  if (!label) return null;
  const there = choices.find((choice) => sameWord(choice.label, label));
  if (there) return there.on ? null : choices.map((choice) => (choice === there ? { ...choice, on: true } : choice));
  return [...choices, { id: null, kind: OWN[section][0], label, on: true }];
}

/** Records keep the word itself, so only a word of one's own that none of
 * them holds can go for good. */
export const canDelete = (choice: Choice, stools: Stool[]) =>
  !BUILT_IN[choice.kind].includes(choice.label) && !stools.some((stool) => [...(stool.symptoms ?? []), ...(stool.characteristics ?? []), ...(stool.hygiene ?? []), stool.floatation].includes(choice.label));

const inWords = new Intl.Collator(undefined, { sensitivity: "base", numeric: true });
export const sorted = (choices: Choice[]) => [...choices].sort((a, b) => inWords.compare(shown(a.label), shown(b.label)));
export const isSorted = (choices: Choice[]) => sorted(choices).every((choice, i) => choice === choices[i]);

/** Puts the choices with these words in this order. All others keep their places. */
export function reordered(choices: Choice[], words: string[]): Choice[] {
  const next = words.flatMap((word) => choices.filter((choice) => choice.label === word));
  return choices.map((choice) => (words.includes(choice.label) ? next.shift()! : choice));
}

/** Two sections can share a row while both have few choices and neither can be closed. */
export const isShort = (section: Section, choices: number) => choices <= FITS_BESIDE && !STOOL_SHEET.folded.includes(section);
