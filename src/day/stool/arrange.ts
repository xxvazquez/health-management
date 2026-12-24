import type { Change } from "@/data/store";
import type { Row } from "@/data/tables";
import { BUILT_IN, PELLETS, PIECES, SIZES, TIMES, type Kind, type Stool } from "./stool";

/** What can be arranged on the stool sheet. The types always come first. */
export const SECTIONS = {
  symptom: "With it",
  how: "How it was",
  pellets: "Pellets",
  pieces: "Pieces",
  size: "Size",
  colour: "Colour",
  paper: "Paper",
  washed: "Washed",
  time: "Time",
  note: "Note",
} as const;
export type Section = keyof typeof SECTIONS;
/** Sections whose choices are the person's own to add and remove. */
export const OWN = { symptom: ["symptom"], how: ["characteristic", "floatation"], paper: ["paper"], washed: ["washed"] } as const satisfies Partial<Record<Section, readonly Kind[]>>;
export type OwnSection = keyof typeof OWN;
export const isOwn = (section: Section): section is OwnSection => section in OWN;

/** Sections on a scale. Their choices can be left out, never added or moved,
 * so that every record keeps its place on the same scale. */
export const FIXED = { pellets: PELLETS, pieces: PIECES, size: SIZES, time: TIMES } as const satisfies Partial<Record<Section, readonly string[]>>;
export type FixedSection = keyof typeof FIXED;
export const isFixed = (section: Section): section is FixedSection => section in FIXED;

export interface Layout {
  order: Section[];
  hidden: Section[];
  /** Sections that share a row, the left one first. */
  beside: [Section, Section][];
  /** Choices left out of the sections on a scale. */
  off: Partial<Record<FixedSection, string[]>>;
}

const known = (value: unknown): value is Section => typeof value === "string" && value in SECTIONS;
const prefsOf = (preferences: Row | undefined) => (preferences?.prefs ?? {}) as Record<string, unknown>;

export function layoutFrom(preferences: Row | undefined): Layout {
  const stored = (prefsOf(preferences).stoolSheet ?? {}) as { order?: unknown[]; hidden?: unknown[]; beside?: unknown[][]; off?: Layout["off"] };
  const order = [...new Set((stored.order ?? []).filter(known))];
  return {
    order: [...order, ...(Object.keys(SECTIONS) as Section[]).filter((section) => !order.includes(section))],
    hidden: (stored.hidden ?? []).filter(known),
    beside: stored.beside ? stored.beside.filter((pair): pair is [Section, Section] => pair.length === 2 && pair.every(known)) : [["pieces", "size"]],
    off: stored.off ?? {},
  };
}
export const saveLayout = (preferences: Row | undefined, layout: Layout): Change[] => [{ table: "user_preferences", row: { prefs: { ...prefsOf(preferences), stoolSheet: layout } } }];

export const FITS_BESIDE = 3;
/** The rows of the sheet: one section, or two that share it. They only do
 * while they follow each other and both are short enough. */
export function rowsOf(sections: Section[], beside: Layout["beside"], short: (section: Section) => boolean): Section[][] {
  const rows: Section[][] = [];
  for (const section of sections) {
    const last = rows.at(-1);
    if (last?.length === 1 && short(section) && short(last[0]) && beside.some(([a, b]) => a === last[0] && b === section)) last.push(section);
    else rows.push([section]);
  }
  return rows;
}
/** Shares or splits the row of two sections. Neither shares another afterwards. */
export function setBeside(layout: Layout, left: Section, right: Section, on: boolean): Layout {
  const others = layout.beside.filter((pair) => !pair.includes(left) && !pair.includes(right));
  return { ...layout, beside: on ? [...others, [left, right]] : others };
}

export interface Choice {
  /** Null while it is still one of the built-in list, not a record. */
  id: string | null;
  kind: Kind;
  label: string;
  on: boolean;
}

/** Every choice of a section in the person's order, those switched off included. */
export function choicesOf(section: OwnSection, options: Row[], preferences: Row | undefined): Choice[] {
  const orders = (prefsOf(preferences).orders ?? {}) as Record<string, string[] | undefined>;
  const placed = (order: string[], id: string | null) => (id && order.includes(id) ? order.indexOf(id) : order.length);
  const all = (OWN[section] as readonly Kind[]).flatMap((kind): Choice[] => {
    const mine = options.filter((option) => option.kind === kind);
    if (mine.length === 0) return BUILT_IN[kind].map((label) => ({ id: null, kind, label, on: true }));
    const order = orders[`stool:${kind}`] ?? [];
    return [...mine]
      .sort((a, b) => placed(order, String(a.id)) - placed(order, String(b.id)) || Number(a.sort_order) - Number(b.sort_order))
      .map((option) => ({ id: String(option.id), kind, label: String(option.label), on: !option.is_archived }));
  });
  const order = orders[`stool:${section}`] ?? [];
  return all.map((choice, i) => ({ choice, i })).sort((a, b) => placed(order, a.choice.id) - placed(order, b.choice.id) || a.i - b.i).map(({ choice }) => choice);
}

const same = (a: Choice, b: Choice) => a.kind === b.kind && a.label === b.label;

/** Saves a section's choices as given. The built-in list becomes records of
 * the person's own with the first change. */
export function saveChoices(section: OwnSection, next: Choice[], options: Row[], preferences: Row | undefined): Change[] {
  const now = choicesOf(section, options, preferences);
  const mine = next.map((choice) => ({ ...choice, id: choice.id ?? crypto.randomUUID() }));
  const changes: Change[] = mine.flatMap((choice, i): Change[] => {
    if (next[i].id === null) return [{ table: "stool_options", row: { id: choice.id, kind: choice.kind, label: choice.label, swatch: null, sort_order: i, is_archived: !choice.on } }];
    const before = now.find((other) => same(other, choice));
    return before?.on === choice.on ? [] : [{ table: "stool_options", edit: { id: choice.id, is_archived: !choice.on } }];
  });
  for (const gone of now) if (gone.id && !next.some((choice) => same(choice, gone))) changes.push({ table: "stool_options", remove: { id: gone.id } });
  const moved = next.length !== now.length || next.some((choice, i) => !same(choice, now[i]));
  if (moved) {
    const prefs = prefsOf(preferences);
    changes.push({ table: "user_preferences", row: { prefs: { ...prefs, orders: { ...(prefs.orders as object | undefined), [`stool:${section}`]: mine.map((choice) => choice.id) } } } });
  }
  return changes;
}

/** Kept in one column of a stool, so a word can only be in one of them. */
const SHARE_A_COLUMN: Partial<Record<OwnSection, OwnSection>> = { paper: "washed", washed: "paper" };
/** The other section that has this word already. */
export function heldBy(section: OwnSection, word: string, options: Row[], preferences: Row | undefined): OwnSection | null {
  const other = SHARE_A_COLUMN[section];
  return other && choicesOf(other, options, preferences).some((choice) => sameWord(choice.label, word)) ? other : null;
}

const tidy = (word: string) => word.trim().replace(/\s+/g, " ");
const sameWord = (a: string, b: string) => tidy(a).toLowerCase() === tidy(b).toLowerCase();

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
