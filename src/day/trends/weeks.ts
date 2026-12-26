import type { Mark } from "../parts/Charts";
import { band, face, type Stool } from "../stool/stool";
import { addDays, addMonths, dayAndMonth, daysBetween, monthName, pastDay, pastDays, weekStart, write } from "../time";
import type { Lift } from "../workout/workout";
import type { Part, Point, Trend } from "./statistics";

/** Records from before were kept too irregularly to compare. */
const RECORDS_FROM = "2026-01-01";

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

/** The most of each week, for the weeks that have a record, with the day it was on. */
export function mostOfWeeks(lifts: Lift[], weeks: Weeks): (Point & { day: string })[] {
  const most = new Map<number, Point & { day: string }>();
  for (const { date, weight_kg } of lifts) {
    const week = weeks.of(date);
    if (week !== null && weight_kg > (most.get(week)?.value ?? -Infinity)) most.set(week, { week, value: weight_kg, day: date });
  }
  return [...most.values()].sort((a, b) => a.week - b.week);
}

/** A stool as one number on the scale of types. One of two types lies between them. */
const typeOf = ({ bristol_scores: types }: Stool) => types.reduce((sum, type) => sum + type, 0) / types.length;

/** The place of a day among the weeks, a Thursday being the middle of its week. */
const placeOf = (day: string, weeks: Weeks) => (daysBetween(weeks.monday(0), day) - 3) / 7;

/** Every stool of these weeks with its place in time. */
export function stoolsOfWeeks(stools: Stool[], weeks: Weeks): Mark[] {
  return stools.filter(({ date }) => weeks.of(date) !== null).map((stool) => ({ id: stool.id, at: placeOf(stool.date, weeks), value: typeOf(stool), tone: `t-${band(face(stool))}` }));
}

const averageOf = (all: { value: number }[]) => all.reduce((sum, { value }) => sum + value, 0) / all.length;

/** The average type of each week, for the weeks that have a stool. */
export function typeOfWeeks(marks: Mark[]): Point[] {
  const weeks = new Map<number, Mark[]>();
  for (const mark of marks) weeks.set(Math.round(mark.at), [...(weeks.get(Math.round(mark.at)) ?? []), mark]);
  return [...weeks].map(([week, all]) => ({ week, value: averageOf(all) })).sort((a, b) => a.week - b.week);
}

/** How many stools of each recorded week are of one kind. */
export function partsOf(marks: Mark[], tone: string): Part[] {
  const weeks = new Map<number, Part>();
  for (const mark of marks) {
    const week = Math.round(mark.at);
    const { some, all } = weeks.get(week) ?? { some: 0, all: 0 };
    weeks.set(week, { week, some: some + (mark.tone === tone ? 1 : 0), all: all + 1 });
  }
  return [...weeks.values()];
}

/** The week from which the time just before the one from `start` on is looked at: as long, or as long as there are records.
 * Null when that is less than half of it, too little to stand beside it. */
export function beforeOf(weeks: Weeks, start: number): number | null {
  const length = weeks.count - start;
  const from = Math.max(0, start - length);
  return start - from >= length / 2 ? from : null;
}

/** The first day looked at of a week, never one from before the first record. */
export function beginOf(weeks: Weeks, week: number): string {
  const monday = weeks.monday(week);
  return monday > weeks.first ? monday : weeks.first;
}
/** The dates of the weeks from one up to another. */
export const datesOf = (weeks: Weeks, from: number, last: number) => pastDays(beginOf(weeks, from), weeks.sunday(last), weeks.today);

/** More weeks than this don't fit side by side. */
const MOST_BARS = 60;
/** On how many different days there is a record in each week from `start` on, or in every four weeks when they are many.
 * Those are whole, so up to three weeks at the beginning have no bar. */
export function daysOfWeeks(days: string[], weeks: Weeks, start: number) {
  const all = [...new Set(days)].flatMap((day) => {
    const week = weeks.of(day);
    return week !== null && week >= start ? [week] : [];
  });
  const count = weeks.count - start;
  const each = count > MOST_BARS ? 4 : 1;
  const from = weeks.count - Math.floor(count / each) * each;
  const bars = Array<number>(Math.floor(count / each)).fill(0);
  for (const week of all) if (week >= from) bars[Math.floor((week - from) / each)]++;
  return { total: all.length, bars, each, from };
}

/** Longer than three months the months count, not the days. */
const QUARTER = 13;

/** "14–20 Dec" for the weeks from `start` on, or "Jan – Dec 2026" when they are many. */
export function spanOf(weeks: Weeks, start: number): string {
  const [from, to] = [weeks.monday(start), weeks.sunday(weeks.count - 1)];
  if (weeks.count - start <= QUARTER) return pastDays(from, to, weeks.today);
  const first = monthName(beginOf(weeks, start).slice(0, 7));
  const last = monthName(to.slice(0, 7));
  return `${first.slice(-4) === last.slice(-4) ? first.slice(0, -5) : first} – ${last}`;
}

/** One day, week or month of a graph, with the average type of its stools, or null without any. */
export interface Stretch {
  at: number;
  value: number | null;
  /** On the axis, and in a sentence. */
  name: string;
  when: string;
}

/** The time from the week `start` on: day by day for up to two weeks, week by week for up to three months, and month by month beyond. */
export function stretchesOf(marks: Mark[], weeks: Weeks, start: number): Stretch[] {
  const count = weeks.count - start;
  const [short, middling] = [count <= 2, count <= QUARTER];
  const parts = new Map<string, string[]>();
  for (let i = 0; i < count * 7; i++) {
    const day = addDays(weeks.monday(start), i);
    if (!middling && day < weeks.first) continue;
    const part = short ? day : middling ? weekStart(day) : day.slice(0, 7);
    parts.set(part, [...(parts.get(part) ?? []), day]);
  }
  return [...parts.values()].map((days) => {
    const [first, last] = [days[0], days.at(-1)!];
    const [from, to] = [placeOf(first, weeks), placeOf(last, weeks)];
    const own = marks.filter(({ at }) => at > from - 0.01 && at < to + 0.01);
    const weekday = write(first, { weekday: "short" });
    const month = pastDay(first, weeks.today).replace(/^\d+ /, "");
    const [name, when] = short ? [count === 1 ? weekday : weekday[0], `${weekday} ${dayAndMonth(first)}`] : middling ? [dayAndMonth(first), `week of ${pastDay(first, weeks.today)}`] : [month, month];
    return { at: (from + to) / 2, value: own.length ? averageOf(own) : null, name, when };
  });
}

/** Only as many names as have room, up to the last one. */
export function namesOf(stretches: Stretch[]) {
  const longest = Math.max(...stretches.map(({ name }) => name.length));
  const room = longest === 1 ? 14 : longest > 4 ? 5 : 7;
  const every = Math.ceil(stretches.length / room);
  return stretches.filter((_, i) => (stretches.length - 1 - i) % every === 0).map(({ at, name }) => ({ at, text: name }));
}

/** The Mondays of a short time. Else the months where they begin, only as many as have room, and the year in place of January once there are several. */
export function monthsOf(weeks: Weeks, start: number) {
  const count = weeks.count - start;
  if (count <= 10) return Array.from({ length: count }, (_, i) => start + i).filter((week) => (weeks.count - 1 - week) % Math.ceil(count / 5) === 0).map((at) => ({ at, text: dayAndMonth(weeks.monday(at)) }));
  const every = count > 120 ? 12 : count > 60 ? 4 : count > 30 ? 2 : 1;
  const names: { at: number; text: string }[] = [];
  for (let month = addMonths(weeks.monday(start).slice(0, 7), 1); `${month}-01` <= weeks.monday(weeks.count - 1); month = addMonths(month, 1)) {
    const n = Number(month.slice(5)) - 1;
    if (n % every === 0) names.push({ at: daysBetween(weeks.monday(0), `${month}-01`) / 7, text: count > 60 && n === 0 ? month.slice(0, 4) : write(`${month}-01`, { month: "short" }) });
  }
  return names;
}

/** A last record older than this says nothing about now. */
const LATELY = 4;

/** When a change was, by the first and last week that have a record in it: "since 2 Nov", or "13 Jul – 30 Aug" when it ended long ago. */
export function whenOf({ from, to }: Trend, weeks: Weeks): string {
  const first = beginOf(weeks, from.week);
  return weeks.count - to.week <= LATELY ? `since ${pastDay(first, weeks.today)}` : pastDays(first, weeks.sunday(to.week), weeks.today);
}
