// When a home task is overdue and when an email reminds of it. The app shows the
// next email by these rules, and home-reminders sends it by the same ones.

import { addDays, addMonths, dateOfMonth, daysBetween, namedDay, writeSpan } from "./days.ts";

export type Repeat = "daily" | "weekdays" | "weekly" | "monthly" | "quarterly" | "twice-yearly";
/** How long a time one record stands for. A weekly sheet of paper only says in which week something was done. */
export type Covers = "day" | "week" | "month" | "quarter";

/** How often a task comes: every time, or once in so many. */
export interface Comes {
  repeat: Repeat;
  every?: number;
  /** The first day an email may remind of it. None is no reminder. */
  remindFrom?: string;
}
export interface Span {
  /** The first day of what it covers. */
  date: string;
  covers: Covers;
}

/** How often a task comes, as stored, and in words. */
export const REPEATS = { daily: "Every day", weekdays: "Working days", weekly: "Every week", monthly: "Every month", quarterly: "Every 3 months", "twice-yearly": "Twice a year" } as const satisfies Record<Repeat, string>;
/** Those that can also come once in so many. The longest that still shows on its sheet. */
export const UNITS: Partial<Record<Repeat, { name: string; most: number }>> = { daily: { name: "days", most: 30 }, weekly: { name: "weeks", most: 12 }, monthly: { name: "months", most: 12 } };
export const writeOften = ({ repeat, every = 1 }: Comes) => (every > 1 ? `Every ${every} ${UNITS[repeat]?.name}` : REPEATS[repeat]);

/** The first day of the next one. */
export function after(covers: Covers, start: string): string {
  if (covers === "day") return addDays(start, 1);
  if (covers === "week") return addDays(start, 7);
  return `${addMonths(start.slice(0, 7), covers === "month" ? 1 : 3)}-01`;
}
export const endOf = (one: Span) => addDays(after(one.covers, one.date), -1);
/** The last one up to that day. */
export const lastOf = <T extends Span>(all: T[], day: string) => all.filter((one) => one.date <= day).sort((a, b) => (endOf(a) < endOf(b) ? -1 : 1)).at(-1);

/** The day one was done, without the weekday once it is of another year. From paper it can be a week, "7–13 Dec",
 * or months, "Sept – Nov", because the sheet doesn't say on which day. */
export function writeDone(one: Span, day: string, name = namedDay): string {
  const end = endOf(one);
  if (one.covers === "day" && end.slice(0, 4) === day.slice(0, 4)) return name(end);
  const inDays = one.covers === "day" || one.covers === "week";
  return writeSpan(one.date, end, { day: inDays ? "numeric" : undefined, month: "short", year: end.slice(0, 4) < day.slice(0, 4) ? "numeric" : undefined });
}

export const isDaily = ({ repeat }: Comes) => repeat === "daily" || repeat === "weekdays";
const MONTHS: Partial<Record<Repeat, number>> = { monthly: 1, quarterly: 3, "twice-yearly": 6 };
/** The last day a task can wait after it was done: so many days, weeks or months later. Not for one of every day. */
export function dueAfter({ repeat, every = 1 }: Comes, last: string): string {
  if (repeat === "daily") return addDays(last, every);
  const months = MONTHS[repeat];
  if (!months) return addDays(last, 7 * every);
  // A month without that day ends sooner.
  const month = addMonths(last.slice(0, 7), months * every);
  const day = `${month}${last.slice(7)}`;
  const end = addDays(`${addMonths(month, 1)}-01`, -1);
  return dateOfMonth(day) > dateOfMonth(end) ? end : day;
}

/** The hour of an email reminder until another is chosen. */
export const REMIND_AT = "09:00";
/** A task of every day has no reminder: it would be an email a day. */
export const canRemind = (task: Comes) => !isDaily(task) || (task.repeat === "daily" && (task.every ?? 1) > 1);
const AGAIN = 7;
/** The first day a task is overdue. */
export const lateFrom = (task: Comes, last: Span) => addDays(dueAfter(task, endOf(last)), 1);
/** The next day, from `day` on, that an email reminds of a task: the first day it is overdue, and every week after that until it is done. */
export function nextEmail(task: Comes, last: Span | undefined, day: string): string | null {
  if (!task.remindFrom || !canRemind(task)) return null;
  const late = last ? lateFrom(task, last) : "";
  const first = late > task.remindFrom ? late : task.remindFrom;
  return addDays(first, AGAIN * Math.max(0, Math.ceil(daysBetween(first, day) / AGAIN)));
}
