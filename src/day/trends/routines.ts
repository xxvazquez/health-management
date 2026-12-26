import { isDaily, lastDone, times, type Done, type HomeTask } from "../home/home";
import { WEEKDAYS, weekday } from "../time";
import { dealt, LEAST_SHARE, LEAST_WEEKS, middle, telling, trendOf, type Point, type Trend } from "./statistics";
import { MOST_BARS, type Weeks } from "./weeks";

/** A routine of every day, by the weeks that have a record of it. A week without one is unknown, never none. */
export interface Days {
  task: HomeTask;
  /** On how many different days of each recorded week. */
  points: Point[];
  days: number;
  /** Those of them that count for what is usual: the week it began in may have started late. */
  whole: Point[];
  /** The days recorded in those, Monday first. */
  weekdays: number[];
  /** The middle of those weeks, and where half of them lie. Null with fewer than 6. */
  usual: { days: number; low: number; high: number } | null;
  trend: Trend | null;
}
/** One that comes less often, by its records. */
export interface Rare {
  task: HomeTask;
  n: number;
  last: Done;
}

/** The value below which this part of them lies. */
function below(values: number[], part: number): number {
  const sorted = [...values].sort((a, b) => a - b);
  const at = (sorted.length - 1) * part;
  return sorted[Math.floor(at)] + (at % 1) * ((sorted[Math.ceil(at)] ?? 0) - sorted[Math.floor(at)]);
}

/** What was recorded of every routine from the week `start` on. Those of every day that were recorded on most days stand first.
 * Of all their changes only those are kept that wouldn't come by chance among so many. */
export function routinesOf(done: Done[], tasks: HomeTask[], weeks: Weeks, start: number): { daily: Days[]; rare: Rare[] } {
  const own = tasks.filter((task) => !task.archived && !task.paperOnly).map((task) => ({ task, all: done.filter((one) => one.taskId === task.id) }));
  const seen = (all: Done[]) => all.filter((one) => (weeks.of(one.date) ?? -1) >= start);
  const daily = own
    .filter(({ task }) => isDaily(task))
    .flatMap(({ task, all }) => {
      const dates = [...new Set(seen(all).flatMap((one) => (one.covers === "day" ? [one.date] : [])))];
      if (!dates.length) return [];
      const first = all.reduce((a, { date }) => (date < a ? date : a), dates[0]);
      const byWeek = new Map<number, number>();
      for (const date of dates) byWeek.set(weeks.of(date)!, (byWeek.get(weeks.of(date)!) ?? 0) + 1);
      const points = [...byWeek].map(([week, value]) => ({ week, value })).sort((a, b) => a.week - b.week);
      const whole = points.filter(({ week }) => weeks.monday(week) >= first);
      const values = whole.map(({ value }) => value);
      const weekdays = WEEKDAYS.map((_, day) => dates.filter((date) => weekday(date) === day && weeks.monday(weeks.of(date)!) >= first).length);
      const usual = whole.length < LEAST_WEEKS ? null : { days: middle(values), low: Math.round(below(values, 0.25)), high: Math.round(below(values, 0.75)) };
      return [{ task, points, days: dates.length, whole, weekdays, usual, trend: trendOf(whole) }];
    });
  const told = telling(daily.map(({ trend }) => trend?.chance ?? null), daily.filter(({ usual }) => usual).length);
  const rare = own
    .filter(({ task }) => !isDaily(task))
    .flatMap(({ task, all }) => {
      const some = seen(all);
      return some.length ? [{ task, n: times(some), last: lastDone(some, task, weeks.today)! }] : [];
    });
  return {
    daily: daily.map((one, i) => ({ ...one, trend: told[i] ? one.trend : null })).sort((a, b) => (b.usual?.days ?? 0) - (a.usual?.days ?? 0) || b.days - a.days),
    rare: rare.sort((a, b) => b.n - a.n),
  };
}

/** The day of the week that differs most from the others. */
export interface Odd {
  day: number;
  more: boolean;
}
/** Fewer weeks than this say nothing about their days. */
export const LEAST_FOR_DAYS = 8;
/** For each routine the weekday it was recorded on more or less often than on the others, or null when that is too little or could be chance.
 * Within each week its days are dealt out at random, and the day furthest from even is compared with the furthest of those (a permutation test).
 * One that is planned on some weekdays only isn't looked at. */
export function oddDays(daily: Days[]): (Odd | null)[] {
  const found = daily.map(({ task, whole, weekdays }) => {
    if (whole.length < LEAST_FOR_DAYS || task.repeat !== "daily" || task.days?.length) return null;
    const even = weekdays.reduce((sum, n) => sum + n, 0) / 7;
    const far = (counts: number[]) => Math.max(...counts.map((n) => Math.abs(n - even)));
    const most = far(weekdays);
    if (most < LEAST_SHARE * whole.length) return null;
    const day = weekdays.findIndex((n) => Math.abs(n - even) === most);
    return { odd: { day, more: weekdays[day] > even }, chance: dealt(whole.map(({ value }) => value), (counts) => far(counts) >= most - 1e-9) };
  });
  const told = telling(found.map((one) => one?.chance ?? null), daily.filter(({ whole }) => whole.length >= LEAST_FOR_DAYS).length);
  return found.map((one, i) => (told[i] ? one!.odd : null));
}

/** The weeks from `start` on as columns, or the middle of every four when they are many. One without a record is null. */
export function columnsOf(points: Point[], weeks: Weeks, start: number) {
  const count = weeks.count - start;
  const each = count > MOST_BARS ? 4 : 1;
  const from = weeks.count - Math.floor(count / each) * each;
  const bars = Array.from({ length: Math.floor(count / each) }, (_, i) => {
    const own = points.filter(({ week }) => week >= from + i * each && week < from + (i + 1) * each).map(({ value }) => value);
    return own.length ? middle(own) : null;
  });
  return { bars, each, from };
}
