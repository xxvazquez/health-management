import type { Row } from "@/data/tables";
import { inOrderOf, namesIn } from "../parts/preferences";
import { clockOf, throughDay } from "../time";

/** A stool as stored, with the columns Day reads. Everything else a record
 * holds stays as it is, because only changed columns are saved. */
export interface Stool extends Row {
  id: string;
  date: string;
  logged_at: string;
  bristol_scores: number[];
  color?: string | null;
  floatation?: string | null;
  amount?: string | null;
  piece_amount?: string | null;
  size?: string | null;
  characteristics?: string[];
  hygiene?: string[];
  symptoms?: string[];
  time_on_toilet_minutes?: number | null;
  /** The minutes are the least it took: 30 with this is "30+". */
  time_on_toilet_or_more?: boolean;
  note?: string | null;
}

export const PELLETS = ["1 pellet", "2–3 pellets", "4–6 pellets", "7–9 pellets", "10+ pellets"];
export const PIECES = ["1–2 pieces", "3 pieces", "4+ pieces"];
/** Records from before can hold "2–3 pieces" and "More than 3 pieces". */
const inPieces = (amount: string | null | undefined) => Boolean(amount?.endsWith("pieces"));
export const SIZES = ["Small", "Medium", "Large"];
export const PAPER = ["Clean", "Slightly Dirty", "Dirty", "Very Dirty"];
/** Every grade of paper, the person's own included. */
export const paperWordsOf = (options: Row[]) => [...PAPER, ...options.filter((option) => option.kind === "paper").map((option) => String(option.label))];
const WASHED = ["Water", "Water and soap", "Wet wipes"];
export const TIMES = ["5", "10", "15", "20", "25", "30", "30+"];

/** What a person can have a list of their own for. */
export type Kind = "color" | "symptom" | "floatation" | "characteristic" | "paper" | "washed";

/** What is offered to anyone without a list of their own. */
export const BUILT_IN: Record<Kind, string[]> = {
  color: ["Brown", "Dark Brown", "Light Brown", "Green", "Yellow", "Black", "Pale"],
  symptom: ["Abdominal cramps", "Anal cramping", "Anal pressure", "Bleeding", "Burning sensation", "Excessive flatulence", "Incomplete evacuation", "Mucus", "Tense pelvic floor", "Urgency", "Visible food particles"],
  floatation: ["Floats", "Partially Floats"],
  characteristic: ["Smelly", "Sticky", "Straining"],
  paper: PAPER,
  washed: WASHED,
};
export const SWATCHES: Record<string, string> = { Brown: "#7d5230", "Dark Brown": "#4a3020", "Light Brown": "#ab8056", Green: "#66682f", Yellow: "#c09a45", Black: "#292423", Pale: "#cfc2a6" };
/** A list of one's own can hold these built-in colours as they used to be. */
const EARLIER_SWATCHES = new Set(["#8a5a34", "#4f3420", "#b98a58", "#4a7a5c", "#d1ab3e", "#2b2b2b", "#cabfa8"]);

export interface Colours {
  words: string[];
  swatch: (label: string) => string | undefined;
}

export interface Choice {
  /** Null while it is still one of the built-in list, not a record. */
  id: string | null;
  kind: Kind;
  /** As stored, also in every stool that has it. */
  label: string;
  /** What the person calls it. */
  name: string;
  on: boolean;
}

/** What a list is called in the person's preferences. */
export const listName = (list: string) => `stool:${list}`;

/** One kind's choices in the person's order, the archived ones included. */
export function listOf(kind: Kind, options: Row[], preferences: Row | undefined): Choice[] {
  const mine = options.filter((option) => option.kind === kind).sort((a, b) => Number(a.sort_order) - Number(b.sort_order));
  if (mine.length === 0) return BUILT_IN[kind].map((label) => ({ id: null, kind, label, name: shown(label), on: true }));
  return inOrderOf(preferences, listName(kind), mine, (option) => String(option.id)).map((option) => ({ id: String(option.id), kind, label: String(option.label), name: shown(String(option.label)), on: !option.is_archived }));
}

/** The colours on offer. What they are called and look like is fixed. */
export function coloursFrom(options: Row[], preferences: Row | undefined): Colours {
  const own = new Map(options.filter((option) => option.kind === "color" && option.swatch).map((option) => [option.label, String(option.swatch)]));
  return {
    words: listOf("color", options, preferences).filter((choice) => choice.on).map((choice) => choice.label),
    swatch: (label) => {
      const chosen = own.get(label);
      return chosen && !(SWATCHES[label] && EARLIER_SWATCHES.has(chosen.toLowerCase())) ? chosen : SWATCHES[label];
    },
  };
}

/** What can be chosen, and whatever this record holds besides. */
export const withStored = (offered: string[], stored: string[]) => [...new Set([...offered, ...stored])];

const SHOWN: Record<string, string> = { "Partially Floats": "Partly floats", "Dark Brown": "Dark brown", "Light Brown": "Light brown", "Slightly Dirty": "Slightly dirty", "Very Dirty": "Very dirty" };
/** Built-in words in sentence case, the person's own exactly as written. */
export const shown = (word: string) => SHOWN[word] ?? word;

/** What the person calls a stored word of this section. */
export type Naming = (section: string, word: string) => string;
export const namesFrom = (preferences: Row | undefined): Naming => (section, word) => namesIn(preferences, listName(section))[word] ?? shown(word);

/** The Bristol types by how hard they are. */
export const BANDS = [
  { band: "hard", name: "Hard", types: [1, 2] },
  { band: "usual", name: "Usual", types: [3, 4, 5] },
  { band: "loose", name: "Loose", types: [6, 7] },
];
export const TYPES = BANDS.flatMap(({ types }) => types);
export const band = (type: number) => BANDS.find(({ types }) => types.includes(type))!.band;

/** The type that stands for several: the one furthest from 4, the most usual. */
export const furthest = (types: number[]) => types.reduce((a, b) => (Math.abs(b - 4) > Math.abs(a - 4) ? b : a));
export const face = (stool: Stool) => furthest(stool.bristol_scores);
/** "1–3" only when every type between is there too. */
export function typesOf(stool: Stool): string {
  const types = [...stool.bristol_scores].sort((a, b) => a - b);
  const last = types.length - 1;
  return last > 0 && types[last] - types[0] === last ? `${types[0]}–${types[last]}` : types.join(", ");
}
export const typeText = (stool: Stool) => `Type ${typesOf(stool)}`;

export function details(stool: Stool, name: Naming): string {
  // What it was cleaned with and the grade of the paper share a column.
  const cleaned = (word: string) => {
    if (PAPER.includes(word)) return `paper ${name("paper", word).toLowerCase()}`;
    if (WASHED.includes(word)) return `cleaned with ${name("washed", word).toLowerCase()}`;
    const asPaper = name("paper", word);
    return asPaper === word ? name("washed", word) : asPaper;
  };
  return [
    ...(stool.symptoms ?? []).map((word) => name("symptom", word)),
    stool.amount,
    stool.piece_amount,
    stool.size,
    stool.color && shown(stool.color),
    ...[stool.floatation, ...(stool.characteristics ?? [])].map((word) => word && name("how", word)),
    ...(stool.hygiene ?? []).map(cleaned),
    timeOf(stool) ? `${timeOf(stool)} min` : null,
    stool.note,
  ]
    .filter((part): part is string => Boolean(part))
    .map((part, i) => (i === 0 ? part.charAt(0).toUpperCase() + part.slice(1) : part))
    .join(", ");
}

export const inOrder = (stools: Stool[]) => [...stools].sort((a, b) => (throughDay(clockOf(a.logged_at)) < throughDay(clockOf(b.logged_at)) ? -1 : 1));

/** Adds or takes away one type. The last one stays: a stool has a type. */
export function toggleType(stool: Stool, type: number): number[] {
  const rest = stool.bristol_scores.filter((score) => score !== type);
  if (rest.length === stool.bristol_scores.length) return [...rest, type].sort((a, b) => a - b);
  return rest.length ? rest : stool.bristol_scores;
}

export const toggle = <T,>(list: T[] | undefined, value: T): T[] => (list?.includes(value) ? list.filter((other) => other !== value) : [...(list ?? []), value]);

/** One grade at a time for the paper; what else it was cleaned with stays. */
export function togglePaper(hygiene: string[] | undefined, grade: string, grades: string[] = PAPER): string[] {
  const rest = (hygiene ?? []).filter((word) => !grades.includes(word));
  return hygiene?.includes(grade) ? rest : [grade, ...rest];
}

/** A number of pieces can be stored in either column: together with pellets
 * in its own, and in many older records in `amount`. */
const piecesOf = (stool: Stool) => stool.piece_amount ?? (inPieces(stool.amount) ? stool.amount! : null);
const pelletsOf = (stool: Stool) => (inPieces(stool.amount) ? null : (stool.amount ?? null));

export function choosePieces(stool: Stool, value: string): Partial<Stool> {
  const next = piecesOf(stool) === value ? null : value;
  return inPieces(stool.amount) ? { amount: null, piece_amount: next } : { piece_amount: next };
}
export function choosePellets(stool: Stool, value: string): Partial<Stool> {
  const next = pelletsOf(stool) === value ? null : value;
  return inPieces(stool.amount) ? { amount: next, piece_amount: piecesOf(stool) } : { amount: next };
}

const timeOf = (stool: Stool) => (stool.time_on_toilet_minutes ? `${stool.time_on_toilet_minutes}${stool.time_on_toilet_or_more ? "+" : ""}` : null);
/** The times on offer, with an exact one recorded earlier in its place. */
export const timesFor = (offered: string[], stored: string[]) => {
  const place = (time: string) => parseInt(time) + (time.endsWith("+") ? 60 : 0);
  return withStored(offered, stored).sort((a, b) => place(a) - place(b));
};
export function chooseTime(stool: Stool, value: string): Partial<Stool> {
  const next = timeOf(stool) === value ? null : value;
  const orMore = Boolean(next?.endsWith("+"));
  return { time_on_toilet_minutes: next ? parseInt(next) : null, ...(orMore !== Boolean(stool.time_on_toilet_or_more) && { time_on_toilet_or_more: orMore }) };
}

/** What a stool holds, by section of its sheet. What it was cleaned with and the grade
 * of the paper share a column. */
export function wordsOf(stool: Stool, paper: string[]) {
  const some = (...words: (string | null | undefined)[]) => words.filter((word): word is string => Boolean(word));
  const hygiene = stool.hygiene ?? [];
  return {
    symptom: stool.symptoms ?? [],
    how: some(...(stool.characteristics ?? []), stool.floatation),
    pellets: some(pelletsOf(stool)),
    pieces: some(piecesOf(stool)),
    size: some(stool.size),
    colour: some(stool.color),
    paper: hygiene.filter((word) => paper.includes(word)),
    washed: hygiene.filter((word) => !paper.includes(word)),
    time: some(timeOf(stool)),
    note: some(stool.note),
  };
}

export const hasDetails = (stool: Stool) => details(stool, (_, word) => word) !== "";

/** An amount as short as fits in a box. */
export const shorter = (value: string) => value.replace(/^More than /, ">").replace(/ (pellets?|pieces)$/, "");
