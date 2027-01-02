import { addDays, addMonths, clearYear, dayAndMonth, daysBetween, monthName, pastDay, pastDays, shortMonth, weekStart } from "../time";
import type { Lift } from "../workout/workout";
import type { Point, Trend } from "./statistics";

/** Records from before were kept too irregularly to compare. */
export const RECORDS_FROM = "2026-01-01";

/** The weeks looked at. They are numbered up to the `last`, the one that ended most recently. */
export interface Weeks {
  today: string;
  first: string;
  count: number;
  /** The Monday and the Sunday of the week with this number. */
  monday: (week: number) => string;
  sunday: (week: number) => string;
  /** The number of the week of a day, or null outside them. */
  of: (day: string) => number | null;
}

/** Every whole week from the first record on. One that isn't over yet is left out. */
export function weeksOf(days: string[], today: string): Weeks {
  const end = weekStart(today);
  const first = days.filter((day) => day >= RECORDS_FROM && day < end).reduce((a, b) => (a < b ? a : b), addDays(end, -7));
  const start = weekStart(first);
  const count = daysBetween(start, end) / 7;
  const monday = (week: number) => addDays(start, week * 7);
  return { today, first, count, monday, sunday: (week) => addDays(monday(week), 6), of: (day) => (day >= first && day < end ? Math.floor(daysBetween(start, day) / 7) : null) };
}

/** The same weeks for one kind of record. Before its first day nothing is known of it, even when others are older. */
export const recordedFrom = (weeks: Weeks, days: string[]): Weeks => ({ ...weeks, first: days.filter((day) => day >= weeks.first).reduce((a, b) => (a && a < b ? a : b), "") || weeks.first });

/** What to say below numbers in which the week that isn't over counts. */
export const UNTIL_TODAY = "This week only until today";

/** The number of the week of a day, also of the week that isn't over, which is `count`. */
export const weekWithNow = (weeks: Weeks, day: string) => (day >= weeks.monday(weeks.count) && day <= weeks.today ? weeks.count : weeks.of(day));

/** The most of each week, for the weeks that have a record, with the day it was on. The week that isn't over, numbered `count`,
 * is in them too: what was reached is reached, though it can still become more. So a trend leaves it out. */
export function mostOfWeeks(lifts: Lift[], weeks: Weeks): (Point & { day: string })[] {
  const most = new Map<number, Point & { day: string }>();
  for (const { date, weight_kg } of lifts) {
    const week = weekWithNow(weeks, date);
    if (week !== null && weight_kg > (most.get(week)?.value ?? -Infinity)) most.set(week, { week, value: weight_kg, day: date });
  }
  return [...most.values()].sort((a, b) => a.week - b.week);
}

/** Where a graph of them ends: with the last whole week, or with this one once it has a record. */
export const lastOf = (points: Point[], weeks: Weeks) => Math.max(weeks.count - 1, points.at(-1)?.week ?? 0);

/** The week from which the time just before the one from `start` on is looked at: as long, or as long as there are records.
 * Null when that is less than half of it, too little to stand beside it. */
export function beforeOf(weeks: Weeks, start: number): number | null {
  const length = weeks.count - start;
  const from = Math.max(weeks.of(weeks.first) ?? 0, start - length);
  return start - from >= length / 2 ? from : null;
}

/** The first day looked at of a week, never one from before the first record. */
export function beginOf(weeks: Weeks, week: number): string {
  const monday = weeks.monday(week);
  return monday > weeks.first ? monday : weeks.first;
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
export const spanOfWeeks = (weeks: Weeks, from: number, last = weeks.count - 1) => spanOf(beginOf(weeks, from), weeks.sunday(last), weeks.today);

/** Up to as many weeks as this are named by their Mondays. */
const SHORT = 10;
/** The Mondays of a short time. Else the months where they begin, only as many as have room, and the year in place of January once there are several. `last` is the last week there is room for. */
export function monthsOf(weeks: Weeks, start: number, last = weeks.count - 1) {
  const count = last + 1 - start;
  if (count <= SHORT) return Array.from({ length: count }, (_, i) => start + i).filter((week) => (last - week) % Math.ceil(count / 5) === 0).map((at) => ({ at, text: dayAndMonth(weeks.monday(at)) }));
  const every = count > 120 ? 12 : count > 60 ? 4 : count > 30 ? 2 : 1;
  const names: { at: number; text: string }[] = [];
  for (let month = addMonths(weeks.monday(start).slice(0, 7), 1); `${month}-01` <= weeks.monday(last); month = addMonths(month, 1)) {
    const n = Number(month.slice(5)) - 1;
    if (n % every === 0) names.push({ at: daysBetween(weeks.monday(0), `${month}-01`) / 7, text: count > 60 && n === 0 ? month.slice(2, 4) : shortMonth(month) });
  }
  return names;
}

/** The same below columns that start with the week `from` and hold `each` weeks: a Monday in the middle of its column, a month where it begins. */
export const namesBelow = (weeks: Weeks, start: number, last: number, { each, from }: { each: number; from: number }) =>
  monthsOf(weeks, start, last).map(({ at, text }) => ({ text, at: last + 1 - start <= SHORT ? at - from : (at - from) / each - 0.5 }));

/** A last record older than this says nothing about now. */
const LATELY = 4;

const goesOn = ({ to }: Trend, weeks: Weeks) => weeks.count - to.week <= LATELY;
/** When a change was, by the first and last week that have a record in it: "since 2 Nov", or "13 Jul – 30 Aug" when it ended long ago. */
export function whenOf(trend: Trend, weeks: Weeks): string {
  const first = beginOf(weeks, trend.from.week);
  return goesOn(trend, weeks) ? `since ${pastDay(first, weeks.today)}` : pastDays(first, weeks.sunday(trend.to.week), weeks.today);
}
/** What something was before it changed: "up from 40 kg". In a row the months below say since when, so only a change that ended long ago has its dates there: "up from 40 kg, 13 Jul – 30 Aug". */
export function changeFrom(was: string, trend: Trend, weeks: Weeks, row = false): string {
  const from = `${trend.by > 0 ? "up" : "down"} from ${was}`;
  if (!goesOn(trend, weeks)) return `${from}, ${whenOf(trend, weeks)}`;
  return row ? from : `${from} ${whenOf(trend, weeks)}`;
}
/** The first number of a period, to stand beside the last one. Null without a clear change, and when the last one went against it, such as one easy week. */
export const beganAt = (points: Point[], trend: Trend | null) => (trend && (points.at(-1)!.value - points[0].value) * trend.by > 0 ? points[0].value : null);
/** When the last number is from, unless it is of this week: "last week", or its day. */
export const lastWhen = ({ week, day }: { week: number; day: string }, weeks: Weeks) => (week === weeks.count ? null : week === weeks.count - 1 ? "last week" : pastDay(day, weeks.today));
