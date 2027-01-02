import { endOf, lastDone, times, type Done, type HomeTask } from "../home/home";
import { doneInWeeks } from "./shares";
import { inARow } from "./marked";
import type { Point } from "./statistics";
import { beginOf, recordedFrom, type Weeks } from "./weeks";

/** One supplement, by what was recorded of it. A day without a record is unknown, so nothing here says that it wasn't taken. */
export interface Taken {
  task: HomeTask;
  /** The different days from the week `start` on, however many doses each has. */
  dates: string[];
  /** On how many of them in each week in which any supplement was recorded. */
  points: Point[];
  /** How many doses were filled in from a sheet by the week or month, which doesn't say on which day. */
  undated: number;
  /** On how many days there was one dose, two, and so on. */
  doses: number[];
  /** For how many days in a row it was recorded. Where a row ends nothing was recorded, which is not the same as not taken. */
  rows: ReturnType<typeof inARow>;
  /** The first and the last record there is, also outside the period. */
  first: Done;
  last: Done;
}

/** The weeks from the first day on which any supplement was recorded. */
export const supplementWeeks = (done: Done[], weeks: Weeks): Weeks => recordedFrom(weeks, done.filter(({ covers }) => covers === "day").map(({ date }) => date));

/** Every supplement that was ever recorded and isn't archived, the one of most days from the week `start` on first. */
export function supplementsOf(done: Done[], tasks: HomeTask[], weeks: Weeks, start: number): Taken[] {
  const ever = done.filter(({ amount, date }) => amount > 0 && date <= weeks.today);
  // One that is archived by now still says that supplements were recorded in that week.
  const seen = [...new Set(doneInWeeks(ever, tasks, weeks, start).flatMap(({ covers, date }) => (covers === "day" ? [weeks.of(date)!] : [])))].sort((a, b) => a - b);
  const from = beginOf(supplementWeeks(ever, weeks), start);
  return tasks
    .filter(({ archived }) => !archived)
    .flatMap((task): Taken[] => {
      const all = ever.filter(({ taskId }) => taskId === task.id);
      const last = lastDone(all, task, weeks.today);
      if (!last) return [];
      const looked = doneInWeeks(all, [task], weeks, start);
      const sheets = looked.filter(({ covers }) => covers !== "day");
      const byDay = new Map<string, number>();
      for (const { covers, date, amount } of looked) if (covers === "day") byDay.set(date, (byDay.get(date) ?? 0) + amount);
      const dates = [...byDay.keys()].sort();
      const inWeek = (week: number) => dates.filter((date) => weeks.of(date) === week).length;
      // A week that a sheet fills in without a day isn't an empty one.
      const onSheet = (week: number) => sheets.some((one) => one.date <= weeks.end(week) && endOf(one) >= weeks.begin(week));
      const counts = [...byDay.values()];
      return [
        {
          task,
          dates,
          points: seen.map((week) => ({ week, value: inWeek(week) })).filter(({ week, value }) => value > 0 || !onSheet(week)),
          undated: times(sheets),
          doses: Array.from({ length: Math.max(0, ...counts) }, (_, i) => counts.filter((n) => n === i + 1).length),
          rows: inARow(all.filter(({ covers }) => covers === "day").map(({ date }) => date), from, weeks.today),
          first: all.reduce((a, b) => (b.date < a.date ? b : a)),
          last,
        },
      ];
    })
    .sort((a, b) => b.dates.length - a.dates.length || b.undated - a.undated);
}
