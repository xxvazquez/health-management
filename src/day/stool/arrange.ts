import { equal } from "@/data/merge";
import type { Change } from "@/data/store";
import type { Row } from "@/data/tables";
import type { Arrangeable } from "../parts/layout";
import { inOrderOf, namesIn, savePrefs, withNames, withOrder } from "../parts/preferences";
import { sameWord, tidy } from "../parts/words";
import { BUILT_IN, listName, listOf, namesFrom, shown, SIZES, SWATCHES, TIMES, type Choice, type Kind, type Stool } from "./stool";

/** What can be arranged on the stool sheet. The types always come first. */
export const SECTIONS = {
  symptom: "Symptoms",
  how: "Details",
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
export const STOOL_SHEET: Arrangeable<Section> = { name: "stoolSheet", sections: SECTIONS, folded: ["symptom"] };
/** Shown only on a stool that has them, and never offered. */
export const NOT_ASKED: readonly Section[] = ["pellets", "pieces"];

/** Sections whose choices are the person's own to add and remove. */
export const OWN = { symptom: ["symptom"], how: ["characteristic", "floatation"], paper: ["paper"], washed: ["washed"] } as const satisfies Partial<Record<Section, readonly Kind[]>>;
export type OwnSection = keyof typeof OWN;
export const isOwn = (section: Section): section is OwnSection => section in OWN;

/** The section that offers this kind of choice. */
export const sectionOf = (kind: unknown) => (Object.keys(OWN) as OwnSection[]).find((section) => (OWN[section] as readonly unknown[]).includes(kind)) ?? "colour";

/** Sections whose choices are records. Colours are too, but can only be archived. */
const LISTS = { ...OWN, colour: ["color"] } as const satisfies Partial<Record<Section, readonly Kind[]>>;
export type ListSection = keyof typeof LISTS;
export const isList = (section: Section): section is ListSection => section in LISTS;

/** Sections on a scale. Their choices can be archived, never added or moved,
 * so that every record keeps its place on the same scale. */
export const FIXED = { size: SIZES, time: TIMES } as const satisfies Partial<Record<Section, readonly string[]>>;
export type FixedSection = keyof typeof FIXED;
export const isFixed = (section: Section): section is FixedSection => section in FIXED;

/** Every choice of a section in the person's order, the archived ones included. */
export function choicesOf(section: ListSection, options: Row[], preferences: Row | undefined): Choice[] {
  const all = (LISTS[section] as readonly Kind[]).flatMap((kind) => listOf(kind, options, preferences)).map((choice) => ({ ...choice, name: namesFrom(preferences)(section, choice.label) }));
  return inOrderOf(preferences, listName(section), all, (choice) => choice.id);
}

/** What tells a choice from all others, also after it got another name. */
export const keyOf = ({ kind, label }: Choice) => `${kind} ${label}`;
/** One of the person's own choices, by that. */
export const choiceBy = (key: string, options: Row[], preferences: Row | undefined) => (Object.keys(OWN) as OwnSection[]).flatMap((section) => choicesOf(section, options, preferences)).find((choice) => keyOf(choice) === key);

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
  // The name of a word that is gone goes too, so that adding the word again starts afresh.
  const names = Object.fromEntries(next.filter((choice) => choice.name !== shown(choice.label)).map((choice) => [choice.label, choice.name]));
  const renamed = !equal(names, namesIn(preferences, listName(section)));
  // One change for both, because each holds all settings.
  if (moved || renamed)
    changes.push(savePrefs(preferences, { ...(moved && withOrder(preferences, listName(section), mine.map((choice) => choice.id))), ...(renamed && withNames(preferences, listName(section), names)) }));
  return changes;
}

/** Kept in one column of a stool, so a word can only be in one of them. */
const SHARE_A_COLUMN: Partial<Record<OwnSection, OwnSection>> = { paper: "washed", washed: "paper" };
/** Where another choice already has this name, or is stored as it. A stool keeps
 * the stored word, so a new one like it would be the same thing to every record. */
export function whereIs(section: OwnSection, word: string, options: Row[], preferences: Row | undefined, except?: Choice): string | null {
  for (const place of [section, SHARE_A_COLUMN[section]]) {
    if (!place) continue;
    const others = choicesOf(place, options, preferences).filter((choice) => !except || !same(choice, except));
    const there = others.find((choice) => sameWord(choice.name, word)) ?? others.find((choice) => sameWord(choice.label, word));
    if (!there) continue;
    const where = place !== section ? SECTIONS[place] : there.on ? "the list" : "Archived";
    return sameWord(there.name, word) ? where : `${where}, as “${there.name}”`;
  }
  return null;
}

/** Adds a word, or brings it back. Null when it is there already. */
export function withWord(section: OwnSection, choices: Choice[], word: string): Choice[] | null {
  const label = tidy(word);
  if (!label) return null;
  const there = choices.find((choice) => sameWord(choice.name, label));
  if (there) return there.on ? null : choices.map((choice) => (choice === there ? { ...choice, on: true } : choice));
  if (choices.some((choice) => sameWord(choice.label, label))) return null;
  return [...choices, { id: null, kind: OWN[section][0], label, name: label, on: true }];
}

/** Gives a choice another name. What is stored stays, so every stool that has it shows the new one. */
export const withName = (choices: Choice[], choice: Choice, name: string): Choice[] => choices.map((other) => (same(other, choice) ? { ...other, name: tidy(name) } : other));

/** Records keep the word itself, so only a word of one's own that none of
 * them holds can go for good. */
export const canDelete = (choice: Choice, stools: Stool[]) =>
  !BUILT_IN[choice.kind].includes(choice.label) && !stools.some((stool) => [...(stool.symptoms ?? []), ...(stool.characteristics ?? []), ...(stool.hygiene ?? []), stool.floatation].includes(choice.label));

/** Puts the choices with these words in this order. All others keep their places. */
export function reordered(choices: Choice[], words: string[]): Choice[] {
  const next = words.flatMap((word) => choices.filter((choice) => choice.label === word));
  return choices.map((choice) => (words.includes(choice.label) ? next.shift()! : choice));
}
