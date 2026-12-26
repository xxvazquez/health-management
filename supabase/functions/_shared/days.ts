// Days as "2026-12-24", for the app and for the Edge Functions alike.

export const two = (n: number) => String(n).padStart(2, "0");
export const iso = (d: Date) => `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
export const noon = (day: string) => new Date(`${day}T12:00`);

export function addDays(day: string, n: number): string {
  const d = noon(day);
  d.setDate(d.getDate() + n);
  return iso(d);
}
export const addMonths = (month: string, n: number) => {
  const d = noon(`${month}-01`);
  d.setMonth(d.getMonth() + n);
  return iso(d).slice(0, 7);
};
export const daysBetween = (from: string, to: string) => Math.round((noon(to).getTime() - noon(from).getTime()) / 86_400_000);
export const dateOfMonth = (day: string) => Number(day.slice(8));

export const write = (day: string, options: Intl.DateTimeFormatOptions) => noon(day).toLocaleDateString("en-GB", options);
/** "7–13 Dec", or one date when both are the same. */
export const writeSpan = (start: string, end: string, options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("en-GB", options).formatRange(noon(start), noon(end));
/** Dates are written in these ways, always with the short month: "24 Dec", "Thursday 24 Dec", "Thu 24 Dec" in a row to fill in, and "Dec 2026". */
export const dayAndMonth = (day: string) => write(day, { day: "numeric", month: "short" });
export const namedDay = (day: string) => `${write(day, { weekday: "short" })} ${dayAndMonth(day)}`;
export const wholeDay = (day: string) => write(day, { weekday: "long", day: "numeric", month: "short" });
/** "14–20 Dec", or "28 Sept – 4 Oct" over two months. */
export const daysAndMonth = (start: string, end: string) => writeSpan(start, end, { day: "numeric", month: "short" }).replace(/^(\d+)\s*–\s*(?=\d+ \D+$)/, "$1–");
