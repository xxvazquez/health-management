// Blood pressure from Apple Health: what the Shortcut sends, and which of it is new.
// The app takes the limits and the ids from here.

import { some } from "./records.ts";

/** The lowest and the highest number the database takes. */
export const LIMITS = { systolic: [40, 300], diastolic: [20, 200], pulse: [20, 300] } as const;
export type Measure = keyof typeof LIMITS;
export const fits = (what: Measure, value: number) => value >= LIMITS[what][0] && value <= LIMITS[what][1];

export const numbers = ({ systolic, diastolic }: { systolic: number; diastolic: number }) => `${systolic}/${diastolic}`;

/** The setting that holds the ids of the readings from Health that were deleted in Lauva. */
export const DELETED = "pressureDeleted";

/** A reading of Apple Health, before it is saved. */
export interface Sent {
  measured_at: string;
  systolic: number;
  diastolic: number;
}

const FIRST_LINE = "Lauva blood pressure 1";
const LISTS = ["systolic times", "systolic values", "systolic units", "diastolic times", "diastolic values", "diastolic units"] as const;
/** How many mmHg one of each unit is. The first time a Shortcut may read Health, it gets Pa. */
const UNITS = new Map([["mmHg", 1], ["Pa", 760 / 101_325], ["kPa", 760_000 / 101_325]]);

/** Reads what the Shortcut “Blood pressure to Lauva” sends. Health keeps the two numbers of a reading apart, so they are joined by their time.
 * `single` is how many have only one of them, and `odd` how many have a number that can't be right. In words, why it can't be read at all. */
export function readSent(text: string): { readings: Sent[]; single: number; odd: number } | string {
  const lines = text.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  if (lines[0] !== FIRST_LINE) return "These aren’t readings from Health.";
  const cut = "Not everything arrived. Run the Shortcut again.";
  const starts = [...LISTS.map((name) => lines.indexOf(name)), lines.indexOf("end")];
  if (starts.some((start, i) => start < 1 || (i > 0 && start < starts[i - 1]))) return cut;
  const [upperTimes, uppers, upperUnits, lowerTimes, lowers, lowerUnits] = LISTS.map((_, i) => lines.slice(starts[i] + 1, starts[i + 1]));
  if ([...upperUnits, ...lowerUnits].some((unit) => !UNITS.has(unit))) return "Lauva doesn’t know the unit of these readings.";
  const upper = byTime(upperTimes, uppers, upperUnits);
  const lower = byTime(lowerTimes, lowers, lowerUnits);
  if (!upper || !lower) return cut;
  const readings: Sent[] = [];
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

/** The whole numbers of each moment, in mmHg. Null when a time, a number or a unit is missing. */
function byTime(times: string[], values: string[], units: string[]): Map<number, number[]> | null {
  if (times.length !== values.length || times.length !== units.length) return null;
  const found = new Map<number, number[]>();
  for (const [i, text] of times.entries()) {
    const time = Date.parse(text);
    // Two decimals first, so that a half is rounded the same way from every unit.
    const value = Math.round(Number((Number(values[i].replace(",", ".")) * UNITS.get(units[i])!).toFixed(2)));
    if (Number.isNaN(time) || Number.isNaN(value)) return null;
    found.set(time, [...(found.get(time) ?? []), value]);
  }
  return found;
}

/** The same reading has the same id each time it is sent, so it is never there twice. */
async function idOf(owner: string, { measured_at, systolic, diastolic }: Sent): Promise<string> {
  const bytes = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`${owner} ${measured_at} ${systolic} ${diastolic}`))).slice(0, 16);
  // The marks of an id made in a way of one's own.
  bytes[6] = (bytes[6] & 0x0f) | 0x80;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = [...bytes].map((byte) => byte.toString(16).padStart(2, "0")).join("");
  return [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20)].join("-");
}

/** Whether an id was made that way. */
export const isFromHealth = (id: string) => id[14] === "8";

const minute = (time: string) => Math.floor(Date.parse(time) / 60_000);

/** Those that aren't in Lauva yet. One that was changed there since is known by its id, one typed there by its minute and numbers, and one deleted there stays deleted. */
export async function newFrom(sent: Sent[], stored: (Sent & { id: string })[], gone: Record<string, unknown>, owner: string): Promise<(Sent & { id: string })[]> {
  const ids = new Set(stored.map(({ id }) => id));
  const typed = new Set(stored.map((reading) => `${minute(reading.measured_at)} ${numbers(reading)}`));
  const found = new Map<string, Sent & { id: string }>();
  for (const one of sent) {
    const id = await idOf(owner, one);
    if (!ids.has(id) && !(id in gone) && !typed.has(`${minute(one.measured_at)} ${numbers(one)}`)) found.set(id, { id, ...one });
  }
  return [...found.values()];
}

/** What the phone says once it is done. */
export const saidOf = (saved: number, single: number, odd: number) =>
  [
    saved ? `${some(saved, "new reading")} saved in Lauva.` : "Nothing new to save.",
    single && `${some(single, "reading")} ${single === 1 ? "has" : "have"} only one number and can’t be saved.`,
    odd && `${some(odd, "reading")} ${odd === 1 ? "has" : "have"} a number that can’t be right.`,
  ]
    .filter(Boolean)
    .join(" ");
