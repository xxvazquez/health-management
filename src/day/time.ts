import { addDays, addMonths, dayAndMonth, daysAndMonth, iso, namedDay, noon, two, write } from "../../supabase/functions/_shared/days";

export { addDays, addMonths, dateOfMonth, dayAndMonth, daysAndMonth, daysBetween, namedDay, two, wholeDay, write, writeSpan } from "../../supabase/functions/_shared/days";

/** Days are "2026-12-24" throughout. A day runs from 3 in the morning to 3
 * the next: what happens at one at night still belongs to the evening. */
const DAY_STARTS = 3;

/** The day a moment belongs to, where the clock was `offset` minutes ahead of world time, or else on this phone. */
export function dayOf(moment: Date, offset?: number | null): string {
  if (typeof offset === "number") return new Date(moment.getTime() + (offset - DAY_STARTS * 60) * 60_000).toISOString().slice(0, 10);
  const d = new Date(moment);
  if (d.getHours() < DAY_STARTS) d.setDate(d.getDate() - 1);
  return iso(d);
}

/** How many minutes the clock of this phone is ahead of world time at that moment. */
export const offsetAt = (moment: string) => 0 - new Date(moment).getTimezoneOffset();

/** The moment that clock time had on that day, as it is stored. `offset` is that of the place, or else of this phone. */
export function momentOf(day: string, clock: string, offset?: number | null): string {
  const [h, m] = clock.split(":").map(Number);
  const date = h < DAY_STARTS ? addDays(day, 1) : day;
  if (typeof offset === "number") return new Date(Date.parse(`${date}T${clock}:00Z`) - offset * 60_000).toISOString();
  const d = noon(date);
  d.setHours(h, m, 0, 0);
  return d.toISOString();
}

/** The clock at that moment, where it was `offset` minutes ahead of world time, or else on this phone. */
export function clockOf(moment: unknown, offset?: unknown): string {
  const d = new Date(String(moment));
  if (Number.isNaN(d.getTime())) return "";
  if (typeof offset === "number") return new Date(d.getTime() + offset * 60_000).toISOString().slice(11, 16);
  return `${two(d.getHours())}:${two(d.getMinutes())}`;
}

/** When something was saved, by the calendar: "26 Dec, 14:05". Empty when that isn't known. */
export function savedAt(moment: unknown): string {
  const clock = clockOf(moment);
  return clock && `${dayAndMonth(iso(new Date(String(moment))))}, ${clock}`;
}

/** Whether a clock time still belongs to the evening before. */
export const isAfterMidnight = (clock: string) => Number(clock.slice(0, 2)) < DAY_STARTS;

/** Why a clock time still to come isn’t saved on this day. */
export const notYet = (clock: string, day: string) => `Not saved: ${isAfterMidnight(clock) ? `${clock} still belongs to the evening before. Add it on ${namedDay(addDays(day, -1))}.` : "that time hasn’t come yet."}`;

/** Sorts clock times through a day, the hours after midnight last. */
export const throughDay = (clock: string) => (isAfterMidnight(clock) ? `1${clock}` : `0${clock}`);

/** In the eight months before this one a date needs no year, also once a new year has begun. */
const CLEAR_MONTHS = 8;
/** Whether a day or a month up to `today` is plain without its year. */
export const clearYear = (day: string, today: string) => day.slice(0, 4) === today.slice(0, 4) || (day < today && day.slice(0, 7) >= addMonths(today.slice(0, 7), -CLEAR_MONTHS));
/** "26 Dec", or "26 Dec 25" when its year isn't plain. */
export const pastDay = (day: string, today: string) => (clearYear(day, today) ? dayAndMonth(day) : write(day, { day: "numeric", month: "short", year: "2-digit" }));
/** The day of a record that isn't of today, as it stands in its sheet: "Wed 23 Dec", or "26 Dec 25" when its year isn't plain. */
export const earlierDay = (day: string, today: string) => day !== today && (clearYear(day, today) ? namedDay(day) : pastDay(day, today));
/** "14–20 Dec", "14–20 Dec 25" when its year isn't plain, or "29 Dec 25 – 20 Dec" when it began in one and ended in the next. */
export const pastDays = (start: string, end: string, today: string) =>
  start.slice(0, 4) !== end.slice(0, 4) ? `${pastDay(start, today)} – ${pastDay(end, today)}` : `${daysAndMonth(start, end)}${clearYear(start, today) ? "" : ` ${end.slice(2, 4)}`}`;
/** From Monday on, in the three letters they always have. */
export const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
/** 0 is Monday, 6 is Sunday. */
export const weekday = (day: string) => (noon(day).getDay() + 6) % 7;
export const weekStart = (day: string) => addDays(day, -weekday(day));
/** "Dec", and "Sept" with its four letters as everywhere. */
export const shortMonth = (month: string) => write(`${month}-01`, { month: "short" });
/** "Dec 26": a year is always its last two numbers. */
export const monthName = (month: string) => write(`${month}-01`, { month: "short", year: "2-digit" });
/** A month to choose: "Dec", or "Dec 25" when its year isn't plain. */
export const menuMonth = (month: string, today: string) => (clearYear(month, today) ? shortMonth(month) : monthName(month));

/** Every day of the month, with how many empty places come before a Monday start. */
export function monthDays(month: string): { lead: number; days: string[] } {
  const first = `${month}-01`;
  const days: string[] = [];
  for (let day = first; day.startsWith(month); day = addDays(day, 1)) days.push(day);
  return { lead: weekday(first), days };
}
