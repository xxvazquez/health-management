import { addDays, addMonths, clearYear, dayAndMonth, daysBetween, monthName, pastDay, pastDays, shortMonth } from "../time";
import { lengthOf, type Period } from "../parts/period";
import type { Lift } from "../workout/workout";
import type { Point, Trend } from "./statistics";

/** Records from before were kept too irregularly to compare. */
export const RECORDS_FROM = "2026-01-01";

/** The weeks looked at, each of seven days. They are numbered up to the last, which ends today, so every period has as many days on any day of the week. */
export interface Weeks {
  today: string;
  first: string;
  count: number;
  /** The first and the last day of the week with this number. */
  begin: (week: number) => string;
  end: (week: number) => string;
  /** The number of the week of a day, or null outside them. */
  of: (day: string) => number | null;
}

/** Every week back from today to the one with the first record. */
export function weeksOf(days: string[], today: string): Weeks {
  const first = days.filter((day) => day >= RECORDS_FROM && day <= today).reduce((a, b) => (a < b ? a : b), addDays(today, -6));
  const count = Math.floor(daysBetween(first, today) / 7) + 1;
  const start = addDays(today, 1 - 7 * count);
  const begin = (week: number) => addDays(start, week * 7);
  return { today, first, count, begin, end: (week) => addDays(begin(week), 6), of: (day) => (day >= first && day <= today ? Math.floor(daysBetween(start, day) / 7) : null) };
}

/** The week in which a period that ends today begins. */
export const startOf = (weeks: Weeks, period: Period) => weeks.count - lengthOf(period, weeks.count);

/** The same weeks for one kind of record. Before its first day nothing is known of it, even when others are older. */
export const recordedFrom = (weeks: Weeks, days: string[]): Weeks => ({ ...weeks, first: days.filter((day) => day >= weeks.first).reduce((a, b) => (a && a < b ? a : b), "") || weeks.first });

/** Whether a week is over for what is usual and for a change. The one that ends today can still become more. */
export const isOver = (weeks: Weeks, week: number) => week < weeks.count - 1;

/** The most of each week, for the weeks that have a record, with the day it was on. */
export function mostOfWeeks(lifts: Lift[], weeks: Weeks): (Point & { day: string })[] {
  const most = new Map<number, Point & { day: string }>();
  for (const { date, weight_kg } of lifts) {
    const week = weeks.of(date);
    if (week !== null && weight_kg > (most.get(week)?.value ?? -Infinity)) most.set(week, { week, value: weight_kg, day: date });
  }
  return [...most.values()].sort((a, b) => a.week - b.week);
}

/** The week from which the time just before the one from `start` on is looked at: as long, or as long as there are records.
 * Null when that is less than half of it, too little to stand beside it. */
export function beforeOf(weeks: Weeks, start: number): number | null {
  const length = weeks.count - start;
  const from = Math.max(weeks.of(weeks.first) ?? 0, start - length);
  return start - from >= length / 2 ? from : null;
}

/** The first day looked at of a week, never one from before the first record. */
export function beginOf(weeks: Weeks, week: number): string {
  const begin = weeks.begin(week);
  return begin > weeks.first ? begin : weeks.first;
}

/** More weeks than this don't fit side by side. */
const MOST_BARS = 60;
/** The weeks from `start` on as bars: one for each, or for every four when they are many. Those are whole, so up to three weeks at the beginning have no bar. */
export function barsOf(weeks: Weeks, start: number) {
  const count = weeks.count - start;
  const each = count > MOST_BARS ? 4 : 1;
  const bars = Math.floor(count / each);
  return { bars, each, from: weeks.count - bars * each };
}

/** On how many different days there is a record in each week from `start` on or four weeks. */
export function daysOfWeeks(days: string[], weeks: Weeks, start: number) {
  const all = [...new Set(days)].flatMap((day) => {
    const week = weeks.of(day);
    return week !== null && week >= start ? [week] : [];
  });
  const { bars: count, each, from } = barsOf(weeks, start);
  const bars = Array<number>(count).fill(0);
  for (const week of all) if (week >= from) bars[Math.floor((week - from) / each)]++;
  return { total: all.length, bars, each, from };
}

/** Three months in weeks. Longer than that the months count, not the weeks or days. */
export const QUARTER = 13;

/** "14–20 Dec" for a short time, or "Jun – Dec" for a long one, and "Jan – Dec 26" when its year isn't plain. */
export function spanOf(from: string, to: string, today: string): string {
  if (daysBetween(from, to) < 7 * QUARTER) return pastDays(from, to, today);
  const [first, last] = [from, to].map((day) => (clearYear(from, today) ? shortMonth : monthName)(day.slice(0, 7)));
  return `${from.slice(0, 4) === to.slice(0, 4) ? shortMonth(from.slice(0, 7)) : first} – ${last}`;
}

/** The same for the weeks from one up to another, or to the last. */
export const spanOfWeeks = (weeks: Weeks, from: number, last = weeks.count - 1) => spanOf(beginOf(weeks, from), weeks.end(last), weeks.today);

/** Up to as many weeks as this are named by their first days. */
const SHORT = 10;
/** Up to as many as this every month has its short name, and up to the next its first letter. */
const NAMES = 35;
const LETTERS = 80;
/** The first days of the weeks of a short time. Else every month where it begins, also the one it starts in and the one of today. Of more than there is room for only some are named, with the year in place of January. */
export function monthsOf(weeks: Weeks, start: number) {
  const last = weeks.count - 1;
  const count = weeks.count - start;
  if (count <= SHORT) return Array.from({ length: count }, (_, i) => start + i).filter((week) => (last - week) % Math.ceil(count / 5) === 0).map((at) => ({ at, text: dayAndMonth(weeks.begin(at)) }));
  const every = count > 120 ? 12 : count > LETTERS ? 4 : 1;
  const names: { at: number; text: string }[] = [];
  for (let month = weeks.end(start).slice(0, 7); month <= weeks.today.slice(0, 7); month = addMonths(month, 1)) {
    const n = Number(month.slice(5)) - 1;
    const text = every > 1 && n === 0 ? month.slice(2, 4) : count > NAMES && every === 1 ? shortMonth(month)[0] : shortMonth(month);
    if (n % every === 0) names.push({ at: Math.max(start, daysBetween(weeks.begin(0), `${month}-01`) / 7), text });
  }
  return names;
}

/** Months of which each has a place of its own, by their first letters once there are too many for their names. */
export const fitting = (months: string[]) => (months.length > 7 ? months.map(([letter]) => letter) : months);

/** The same below columns that start with the week `from` and hold `each` weeks: a first day in the middle of its column, a month where it begins. */
export const namesBelow = (weeks: Weeks, start: number, { each, from }: { each: number; from: number }) =>
  monthsOf(weeks, start).map(({ at, text }) => ({ text, at: weeks.count - start <= SHORT ? at - from : Math.max(0, at - from) / each - 0.5 }));

/** A last record older than this says nothing about now. */
const LATELY = 4;

const goesOn = ({ to }: Trend, weeks: Weeks) => weeks.count - 1 - to.week <= LATELY;
/** When a change was, by the first and last week that have a record in it: "since 2 Nov", or "13 Jul – 30 Aug" when it ended long ago. */
export function whenOf(trend: Trend, weeks: Weeks): string {
  const first = beginOf(weeks, trend.from.week);
  return goesOn(trend, weeks) ? `since ${pastDay(first, weeks.today)}` : pastDays(first, weeks.end(trend.to.week), weeks.today);
}
/** What something was before it changed: "up from 40 kg". In a row the months below say since when, so only a change that ended long ago has its dates there: "up from 40 kg, 13 Jul – 30 Aug". */
export function changeFrom(was: string, trend: Trend, weeks: Weeks, row = false): string {
  const from = `${trend.by > 0 ? "up" : "down"} from ${was}`;
  if (!goesOn(trend, weeks)) return `${from}, ${whenOf(trend, weeks)}`;
  return row ? from : `${from} ${whenOf(trend, weeks)}`;
}
/** The first number of a period, to stand beside the last one. Null without a clear change, and when the last one went against it, such as one easy week. */
export const beganAt = (points: Point[], trend: Trend | null) => (trend && (points.at(-1)!.value - points[0].value) * trend.by > 0 ? points[0].value : null);
/** The day of the last number, unless it is of the last seven days. */
export const lastWhen = ({ week, day }: { week: number; day: string }, weeks: Weeks) => (isOver(weeks, week) ? pastDay(day, weeks.today) : null);
