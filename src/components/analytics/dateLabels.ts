import { addDaysToDate } from "@/lib/aggregations/common";

/** "3 Nov", with the year when it isn't this year's or `withYear` is set. */
export function calendarDate(date: string, today: string, withYear = false): string {
  const year = withYear || date.slice(0, 4) !== today.slice(0, 4);
  return new Date(`${date}T00:00:00`).toLocaleDateString(undefined, { day: "numeric", month: "short", year: year ? "numeric" : undefined });
}

/** "Today", "Yesterday", otherwise the calendar date. */
export function dayLabel(date: string, today: string): string {
  if (date === today) return "Today";
  if (date === addDaysToDate(today, -1)) return "Yesterday";
  return calendarDate(date, today);
}

/** "Week of 3 Nov" — a week is always named by its date. */
export function weekOfLabel(start: string, today: string, withYear = false): string {
  return `Week of ${calendarDate(start, today, withYear)}`;
}
