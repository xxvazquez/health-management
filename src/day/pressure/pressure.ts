import type { Row } from "@/data/tables";
import { some } from "../../../supabase/functions/_shared/records";
import { clockOf, dayOf } from "../time";

/** One reading, as it is stored. */
export interface Reading extends Row {
  id: string;
  measured_at: string;
  systolic: number;
  diastolic: number;
  pulse?: number | null;
  note?: string | null;
}

/** The lowest and the highest number the database takes. */
export const LIMITS = { systolic: [40, 300], diastolic: [20, 200], pulse: [20, 300] } as const;
export type Measure = keyof typeof LIMITS;
const fits = (what: Measure, value: number) => value >= LIMITS[what][0] && value <= LIMITS[what][1];

export const LEVELS = { high: "High", low: "Low", normal: "Normal" } as const;
export type Level = keyof typeof LEVELS;
/** Low is under 90 or under 60, high from 130 or from 80. One that is both is high. */
export const levelOf = ({ systolic, diastolic }: Pick<Reading, "systolic" | "diastolic">): Level => (systolic >= 130 || diastolic >= 80 ? "high" : systolic < 90 || diastolic < 60 ? "low" : "normal");

export const numbers = ({ systolic, diastolic }: Pick<Reading, "systolic" | "diastolic">) => `${systolic}/${diastolic}`;

/** The readings of each day, from early to late. */
export function byDayFrom(readings: Reading[]): Map<string, Reading[]> {
  const days = new Map<string, Reading[]>();
  for (const reading of [...readings].sort((a, b) => Date.parse(a.measured_at) - Date.parse(b.measured_at))) {
    const day = dayOf(new Date(reading.measured_at));
    days.set(day, [...(days.get(day) ?? []), reading]);
  }
  return days;
}

/** What is typed for a reading. */
export interface Typed {
  systolic: string;
  diastolic: string;
  pulse: string;
}

/** What is wrong with each number, if anything. */
export function wrongIn(typed: Typed): Partial<Record<Measure, string>> {
  const wrong: Partial<Record<Measure, string>> = {};
  for (const what of Object.keys(LIMITS) as Measure[]) if (typed[what] && !fits(what, Number(typed[what]))) wrong[what] = `It has to be from ${LIMITS[what].join(" to ")}.`;
  if (!wrong.systolic && !wrong.diastolic && Number(typed.diastolic) >= Number(typed.systolic)) wrong.diastolic = "It has to be lower than systolic.";
  return wrong;
}

/** A reading of Apple Health, before it is saved. */
export type Copied = Pick<Reading, "measured_at" | "systolic" | "diastolic">;

const FIRST_LINE = "Lauva blood pressure 1";
const LISTS = ["systolic times", "systolic values", "diastolic times", "diastolic values"] as const;

/** Reads what the Shortcut “Blood pressure to Lauva” copied. Health keeps the two numbers of a reading apart, so they are joined by their time.
 * `single` is how many have only one of them, and `odd` how many have a number that can't be right. In words, why it can't be read at all. */
export function readCopied(text: string): { readings: Copied[]; single: number; odd: number } | string {
  const lines = text.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  if (lines[0] !== FIRST_LINE) return "That isn’t from Health. Run the Shortcut, then paste again.";
  const cut = "Not all of it was copied. Run the Shortcut again.";
  const starts = [...LISTS.map((name) => lines.indexOf(name)), lines.indexOf("end")];
  if (starts.some((start, i) => start < 1 || (i > 0 && start < starts[i - 1]))) return cut;
  const [upperTimes, uppers, lowerTimes, lowers] = LISTS.map((_, i) => lines.slice(starts[i] + 1, starts[i + 1]));
  const upper = byTime(upperTimes, uppers);
  const lower = byTime(lowerTimes, lowers);
  if (!upper || !lower) return cut;
  const readings: Copied[] = [];
  let single = 0;
  let odd = 0;
  for (const time of new Set([...upper.keys(), ...lower.keys()])) {
    const [tops, bottoms] = [upper.get(time) ?? [], lower.get(time) ?? []];
    // With one missing there is no telling which of them belong together.
    if (tops.length !== bottoms.length) single += Math.max(tops.length, bottoms.length);
    else
      tops.forEach((systolic, i) => {
        const diastolic = bottoms[i];
        if (fits("systolic", systolic) && fits("diastolic", diastolic) && diastolic < systolic) readings.push({ measured_at: new Date(time).toISOString(), systolic, diastolic });
        else odd++;
      });
  }
  return { readings, single, odd };
}

/** The whole numbers of each moment. Null when a time or a number is missing. */
function byTime(times: string[], values: string[]): Map<number, number[]> | null {
  if (times.length !== values.length) return null;
  const found = new Map<number, number[]>();
  for (const [i, text] of times.entries()) {
    const time = Date.parse(text);
    const value = Math.round(Number(values[i].replace(",", ".")));
    if (Number.isNaN(time) || Number.isNaN(value)) return null;
    found.set(time, [...(found.get(time) ?? []), value]);
  }
  return found;
}

/** The same reading has the same id on every device and each time it is pasted, so it is never there twice. */
async function idOf(owner: string, { measured_at, systolic, diastolic }: Copied): Promise<string> {
  const bytes = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`${owner} ${measured_at} ${systolic} ${diastolic}`))).slice(0, 16);
  // The marks of an id made in a way of one's own.
  bytes[6] = (bytes[6] & 0x0f) | 0x80;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = [...bytes].map((byte) => byte.toString(16).padStart(2, "0")).join("");
  return [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20)].join("-");
}

const minute = (time: string) => Math.floor(Date.parse(time) / 60_000);

/** Those that aren't in Lauva yet. One that was changed here since is known by its id, and one typed here by its minute and numbers. */
export async function newFrom(copied: Copied[], stored: Row[], owner: string): Promise<Reading[]> {
  const ids = new Set(stored.map(({ id }) => id));
  const typed = new Set((stored as Reading[]).map((reading) => `${minute(reading.measured_at)} ${numbers(reading)}`));
  const found = new Map<string, Reading>();
  for (const one of copied) {
    const id = await idOf(owner, one);
    if (!ids.has(id) && !typed.has(`${minute(one.measured_at)} ${numbers(one)}`)) found.set(id, { id, ...one, pulse: null, note: null });
  }
  return [...found.values()];
}

/** What is said about those that aren't saved. */
export const leftOut = (known: number, single: number, odd: number) =>
  [known && `${known} ${known === 1 ? "is" : "are"} already in Lauva.`, single && `${some(single, "reading")} ${single === 1 ? "has" : "have"} only one number and can’t be saved.`, odd && `${some(odd, "reading")} ${odd === 1 ? "has" : "have"} a number that can’t be right.`].filter(Boolean).join(" ");

/** What a reading holds, in words. */
export const readingFacts = (reading: Reading) => [
  { name: "Time", value: clockOf(reading.measured_at) },
  { name: "Blood pressure", value: numbers(reading) },
  ...(reading.pulse ? [{ name: "Pulse", value: String(reading.pulse) }] : []),
  ...(reading.note ? [{ name: "Note", value: reading.note }] : []),
];
