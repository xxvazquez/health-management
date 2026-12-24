import type { Row } from "@/data/tables";
import { clockOf, throughDay } from "./time";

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
export const WASHED = ["Water", "Water and soap", "Wet wipes"];
export const TIMES = ["5", "10", "15", "20", "25", "30", "30+"];

type Kind = "color" | "symptom" | "floatation" | "characteristic";

/** What is offered to anyone without a list of their own. */
const BUILT_IN: Record<Kind, string[]> = {
  color: ["Brown", "Dark Brown", "Light Brown", "Green", "Yellow", "Black", "Pale"],
  symptom: ["Abdominal cramps", "Anal cramping", "Anal pressure", "Bleeding", "Burning sensation", "Excessive flatulence", "Incomplete evacuation", "Mucus", "Tense pelvic floor", "Urgency", "Visible food particles"],
  floatation: ["Floats", "Partially Floats"],
  characteristic: ["Smelly", "Sticky", "Straining"],
};
const SWATCHES: Record<string, string> = { Brown: "#7d5230", "Dark Brown": "#4a3020", "Light Brown": "#ab8056", Green: "#66682f", Yellow: "#c09a45", Black: "#292423", Pale: "#cfc2a6" };
/** A list of one's own can hold these built-in colours as they used to be. */
const EARLIER_SWATCHES = new Set(["#8a5a34", "#4f3420", "#b98a58", "#4a7a5c", "#d1ab3e", "#2b2b2b", "#cabfa8"]);

export interface Choices extends Record<Kind, string[]> {
  swatch: (label: string) => string | undefined;
}

/** The person's own words for a stool, in their own order. */
export function choicesFrom(options: Row[], preferences: Row | undefined): Choices {
  const orders = ((preferences?.prefs as Row | undefined)?.orders ?? {}) as Record<string, string[] | undefined>;
  const list = (kind: Kind) => {
    const mine = options.filter((option) => option.kind === kind);
    if (mine.length === 0) return BUILT_IN[kind];
    const order = orders[`stool:${kind}`] ?? [];
    const place = (option: Row) => (order.includes(String(option.id)) ? order.indexOf(String(option.id)) : order.length);
    return mine
      .filter((option) => !option.is_archived)
      .sort((a, b) => place(a) - place(b) || Number(a.sort_order) - Number(b.sort_order))
      .map((option) => String(option.label));
  };
  const own = new Map(options.filter((option) => option.kind === "color" && option.swatch).map((option) => [option.label, String(option.swatch)]));
  return {
    color: list("color"),
    symptom: list("symptom"),
    floatation: list("floatation"),
    characteristic: list("characteristic"),
    swatch: (label) => {
      const mine = own.get(label);
      return mine && !(SWATCHES[label] && EARLIER_SWATCHES.has(mine.toLowerCase())) ? mine : SWATCHES[label];
    },
  };
}

/** What can be chosen, and whatever this record holds besides. */
export const withStored = <T,>(offered: T[], stored: (T | null | undefined)[]): T[] => [...offered, ...stored.filter((value): value is T => value !== null && value !== undefined && !offered.includes(value))];

const SHOWN: Record<string, string> = { "Partially Floats": "Partly floats", "Dark Brown": "Dark brown", "Light Brown": "Light brown", "Slightly Dirty": "Slightly dirty", "Very Dirty": "Very dirty" };
/** Built-in words in sentence case, the person's own exactly as written. */
export const shown = (word: string) => SHOWN[word] ?? word;

/** A stool with several types shows the one furthest from 4. */
export const face = (stool: Stool) => stool.bristol_scores.reduce((a, b) => (Math.abs(b - 4) > Math.abs(a - 4) ? b : a));
export const band = (type: number) => (type < 3 ? "hard" : type < 6 ? "usual" : "loose");
export const typeText = (stool: Stool) => `Type ${[...stool.bristol_scores].sort((a, b) => a - b).join("–")}`;

export function details(stool: Stool): string {
  const hygiene = stool.hygiene ?? [];
  return [
    ...(stool.symptoms ?? []),
    stool.amount,
    stool.piece_amount,
    stool.size,
    stool.color,
    stool.floatation,
    ...(stool.characteristics ?? []),
    ...hygiene.map((word) => (PAPER.includes(word) ? `paper ${shown(word).toLowerCase()}` : `washed with ${word.toLowerCase()}`)),
    timeOf(stool) ? `${timeOf(stool)} min` : null,
    stool.note,
  ]
    .filter((part): part is string => Boolean(part))
    .map(shown)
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

/** One grade at a time for the paper; ways of washing stay as they are. */
export function togglePaper(hygiene: string[] | undefined, grade: string): string[] {
  const rest = (hygiene ?? []).filter((word) => !PAPER.includes(word));
  return hygiene?.includes(grade) ? rest : [grade, ...rest];
}

/** A number of pieces can be stored in either column: together with pellets
 * in its own, and in many older records in `amount`. */
export const piecesOf = (stool: Stool) => stool.piece_amount ?? (inPieces(stool.amount) ? stool.amount! : null);
export const pelletsOf = (stool: Stool) => (inPieces(stool.amount) ? null : (stool.amount ?? null));

export function choosePieces(stool: Stool, value: string): Partial<Stool> {
  const next = piecesOf(stool) === value ? null : value;
  return inPieces(stool.amount) ? { amount: null, piece_amount: next } : { piece_amount: next };
}
export function choosePellets(stool: Stool, value: string): Partial<Stool> {
  const next = pelletsOf(stool) === value ? null : value;
  return inPieces(stool.amount) ? { amount: next, piece_amount: piecesOf(stool) } : { amount: next };
}

export const timeOf = (stool: Stool) => (stool.time_on_toilet_minutes ? `${stool.time_on_toilet_minutes}${stool.time_on_toilet_or_more ? "+" : ""}` : null);
/** The times on offer, with an exact one recorded earlier in its place. */
export const timesFor = (stool: Stool) => {
  const place = (time: string) => parseInt(time) + (time.endsWith("+") ? 60 : 0);
  return withStored(TIMES, [timeOf(stool)]).sort((a, b) => place(a) - place(b));
};
export function chooseTime(stool: Stool, value: string): Partial<Stool> {
  const next = timeOf(stool) === value ? null : value;
  const orMore = Boolean(next?.endsWith("+"));
  return { time_on_toilet_minutes: next ? parseInt(next) : null, ...(orMore !== Boolean(stool.time_on_toilet_or_more) && { time_on_toilet_or_more: orMore }) };
}

export const hasDetails = (stool: Stool) => details(stool) !== "";
