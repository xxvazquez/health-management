import type { Change } from "@/data/store";
import type { Row } from "@/data/tables";
import { prefsOf, savePrefs } from "../parts/preferences";
import { DELETED, fits, isFromHealth, LIMITS, numbers, type Measure } from "../../../supabase/functions/_shared/pressure";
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

export const LEVELS = { low: "Low", normal: "Normal", high: "High" } as const;
export type Level = keyof typeof LEVELS;
/** Low is under 90 or under 60, high from 130 or from 80. One that is both is high. */
export const levelOf = ({ systolic, diastolic }: Pick<Reading, "systolic" | "diastolic">): Level => (systolic >= 130 || diastolic >= 80 ? "high" : systolic < 90 || diastolic < 60 ? "low" : "normal");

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

/** What a reading holds, in words. */
export const readingFacts = (reading: Reading) => [
  { name: "Time", value: clockOf(reading.measured_at) },
  { name: "Blood pressure", value: numbers(reading) },
  ...(reading.pulse ? [{ name: "Pulse", value: String(reading.pulse) }] : []),
  ...(reading.note ? [{ name: "Note", value: reading.note }] : []),
];

/** Deletes a reading. One that came from Health is remembered, so that the next time the Shortcut runs it doesn't come back. */
export const deleted = (preferences: Row | undefined, id: string): Change[] => [
  { table: "blood_pressure", remove: { id } },
  ...(isFromHealth(id) ? [savePrefs(preferences, { [DELETED]: { ...(prefsOf(preferences)[DELETED] as Row | undefined), [id]: true } })] : []),
];
