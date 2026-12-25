/** Days are "2026-12-24" throughout. A day runs from 3 in the morning to 3
 * the next: what happens at one at night still belongs to the evening. */
const DAY_STARTS = 3;

export const two = (n: number) => String(n).padStart(2, "0");
const iso = (d: Date) => `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
const noon = (day: string) => new Date(`${day}T12:00`);

export function dayOf(moment: Date): string {
  const d = new Date(moment);
  if (d.getHours() < DAY_STARTS) d.setDate(d.getDate() - 1);
  return iso(d);
}

export function addDays(day: string, n: number): string {
  const d = noon(day);
  d.setDate(d.getDate() + n);
  return iso(d);
}

export const daysBetween = (from: string, to: string) => Math.round((noon(to).getTime() - noon(from).getTime()) / 86_400_000);

/** The moment that clock time had on that day, as it is stored. */
export function momentOf(day: string, clock: string): string {
  const [h, m] = clock.split(":").map(Number);
  const d = noon(h < DAY_STARTS ? addDays(day, 1) : day);
  d.setHours(h, m, 0, 0);
  return d.toISOString();
}

export function clockOf(moment: unknown): string {
  const d = new Date(String(moment));
  return Number.isNaN(d.getTime()) ? "" : `${two(d.getHours())}:${two(d.getMinutes())}`;
}

/** Sorts clock times through a day, the hours after midnight last. */
export const throughDay = (clock: string) => (Number(clock.slice(0, 2)) < DAY_STARTS ? `1${clock}` : `0${clock}`);

export const write = (day: string, options: Intl.DateTimeFormatOptions) => noon(day).toLocaleDateString("en-GB", options);
/** "7–13 Dec", or one date when both are the same. */
export const writeSpan = (start: string, end: string, options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("en-GB", options).formatRange(noon(start), noon(end));
/** Dates are written in these ways, always with the short month: "24 Dec", "Thursday 24 Dec", "Thu 24 Dec" in a row to fill in, and "Dec 2026". */
export const dayAndMonth = (day: string) => write(day, { day: "numeric", month: "short" });
/** "Tue 22 Dec". */
export const namedDay = (day: string) => `${write(day, { weekday: "short" })} ${dayAndMonth(day)}`;
/** "Tu 22 Dec", only for the small last dates in a row of boxes. Two letters, so that Tuesday and Thursday differ. */
export const shortDay = (day: string) => `${write(day, { weekday: "short" }).slice(0, 2)} ${dayAndMonth(day)}`;
export const wholeDay = (day: string) => write(day, { weekday: "long", day: "numeric", month: "short" });
export const monthName = (month: string) => write(`${month}-01`, { month: "short", year: "numeric" });
export const dateOfMonth = (day: string) => Number(day.slice(8));

/** Every day of the month, with how many empty places come before a Monday start. */
export function monthDays(month: string): { lead: number; days: string[] } {
  const first = `${month}-01`;
  const days: string[] = [];
  for (let day = first; day.startsWith(month); day = addDays(day, 1)) days.push(day);
  return { lead: (noon(first).getDay() + 6) % 7, days };
}
export const addMonths = (month: string, n: number) => {
  const d = noon(`${month}-01`);
  d.setMonth(d.getMonth() + n);
  return iso(d).slice(0, 7);
};
