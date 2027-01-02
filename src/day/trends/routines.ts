import { isDaily, lastDone, times, type Done, type HomeTask } from "../home/home";
import { WEEKDAYS, weekday } from "../time";
import { LEAST_WEEKS, middle, trendsOf, type Point, type Trend } from "./statistics";
import { barsOf, weekWithNow, type Weeks } from "./weeks";

/** A routine of every day, by the weeks that have a record of it. A week without one is unknown, never none. */
export interface Days {
  task: HomeTask;
  /** On how many different days of each recorded week, also of the one that isn't over. */
  points: Point[];
  days: number;
  /** Those days. */
  dates: string[];
  /** Those of them that count for what is usual: the week it began in may have started late, and this one can still become more. */
  whole: Point[];
  /** The days recorded in those, Monday first. */
  weekdays: number[];
  /** The middle of those weeks, and where half of them lie. Null with fewer than 6. */
  usual: { days: number; low: number; high: number } | null;
  trend: Trend | null;
}
/** One that comes less often, by its records. */
interface Rare {
  task: HomeTask;
  n: number;
  last: Done;
}

/** How many days a week it was when a change began and how many it is now, by the line of the change. */
export const levelsOf = ({ from, to }: Trend) => [from, to].map(({ value }) => Math.min(7, Math.max(1, Math.round(value))));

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
  const seen = (all: Done[]) => all.filter((one) => (weekWithNow(weeks, one.date) ?? -1) >= start);
  const daily = own
    .filter(({ task }) => isDaily(task))
    .flatMap(({ task, all }) => {
      const dates = [...new Set(seen(all).flatMap((one) => (one.covers === "day" ? [one.date] : [])))];
      if (!dates.length) return [];
      const first = all.reduce((a, { date }) => (date < a ? date : a), dates[0]);
      const byWeek = new Map<number, number>();
      const weekOf = (date: string) => weekWithNow(weeks, date)!;
      for (const date of dates) byWeek.set(weekOf(date), (byWeek.get(weekOf(date)) ?? 0) + 1);
      const points = [...byWeek].map(([week, value]) => ({ week, value })).sort((a, b) => a.week - b.week);
      const counts = (week: number) => week < weeks.count && weeks.monday(week) >= first;
      const whole = points.filter(({ week }) => counts(week));
      const values = whole.map(({ value }) => value);
      const weekdays = WEEKDAYS.map((_, day) => dates.filter((date) => weekday(date) === day && counts(weekOf(date))).length);
      const usual = whole.length < LEAST_WEEKS ? null : { days: middle(values), low: Math.round(below(values, 0.25)), high: Math.round(below(values, 0.75)) };
      return [{ task, points, dates, days: dates.length, whole, weekdays, usual }];
    });
  const trends = trendsOf(daily.map(({ whole }) => whole));
  const rare = own
    .filter(({ task }) => !isDaily(task))
    .flatMap(({ task, all }) => {
      const some = seen(all);
      return some.length ? [{ task, n: times(some), last: lastDone(some, task, weeks.today)! }] : [];
    });
  return {
    daily: daily.map((one, i) => ({ ...one, trend: trends[i] })).sort((a, b) => (b.usual?.days ?? 0) - (a.usual?.days ?? 0) || b.days - a.days),
    rare: rare.sort((a, b) => b.n - a.n),
  };
}

/** Fewer weeks than this say nothing about their days. */
export const LEAST_FOR_DAYS = 8;

/** The weeks from `start` on as columns, or the middle of every four when they are many. One without a record is null.
 * When `last` is the week that isn't over, it has a column of its own at the end. */
export function columnsOf(points: Point[], weeks: Weeks, start: number, last: number) {
  const { bars: count, each, from } = barsOf(weeks, start);
  const bars = Array.from({ length: last < weeks.count ? count : count + 1 }, (_, i) => {
    const own = points.filter(({ week }) => week >= from + i * each && week < from + (i + 1) * each).map(({ value }) => value);
    return own.length ? middle(own) : null;
  });
  return { bars, each, from };
}
