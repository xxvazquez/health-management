import { addDays, dayAndMonth, iso, noon, two, write, writeSpan } from "../../supabase/functions/_shared/days";

export { addDays, addMonths, dateOfMonth, dayAndMonth, daysBetween, namedDay, two, wholeDay, write } from "../../supabase/functions/_shared/days";

/** Days are "2026-12-24" throughout. A day runs from 3 in the morning to 3
 * the next: what happens at one at night still belongs to the evening. */
const DAY_STARTS = 3;

export function dayOf(moment: Date): string {
  const d = new Date(moment);
  if (d.getHours() < DAY_STARTS) d.setDate(d.getDate() - 1);
  return iso(d);
}

/** The moment that clock time had on that day, as it is stored. */
export function momentOf(day: string, clock: string): string {
  const [h, m] = clock.split(":").map(Number);
  const d = noon(h < DAY_STARTS ? addDays(day, 1) : day);
  d.setHours(h, m, 0, 0);
  return d.toISOString();
}

/** "14–20 Dec", or "28 Sept – 4 Oct" over two months. */
export const daysAndMonth = (start: string, end: string) => writeSpan(start, end, { day: "numeric", month: "short" }).replace(/^(\d+)\s*–\s*(?=\d+ \D+$)/, "$1–");

export function clockOf(moment: unknown): string {
  const d = new Date(String(moment));
  return Number.isNaN(d.getTime()) ? "" : `${two(d.getHours())}:${two(d.getMinutes())}`;
}

/** Sorts clock times through a day, the hours after midnight last. */
export const throughDay = (clock: string) => (Number(clock.slice(0, 2)) < DAY_STARTS ? `1${clock}` : `0${clock}`);

/** "Tu 22 Dec", only for the small last dates in a row of boxes. Two letters, so that Tuesday and Thursday differ. */
export const shortDay = (day: string) => `${write(day, { weekday: "short" }).slice(0, 2)} ${dayAndMonth(day)}`;
export const monthName = (month: string) => write(`${month}-01`, { month: "short", year: "numeric" });

/** Every day of the month, with how many empty places come before a Monday start. */
export function monthDays(month: string): { lead: number; days: string[] } {
  const first = `${month}-01`;
  const days: string[] = [];
  for (let day = first; day.startsWith(month); day = addDays(day, 1)) days.push(day);
  return { lead: (noon(first).getDay() + 6) % 7, days };
}
