import { Columns, DayMarks, type Name } from "../parts/Charts";
import { addDays, dayAndMonth, daysBetween, weekday } from "../time";
import { columnsOf } from "./routines";
import type { Point } from "./statistics";
import { beginOf, namesBelow, type Weeks } from "./weeks";

/** Up to this many weeks every day has a mark of its own. With more of them each week is a column. */
export const DAY_BY_DAY = 5;
export const isDayByDay = (weeks: Weeks, start: number) => weeks.count - start <= DAY_BY_DAY;

/** With `now` the last one is the week that isn't over. */
export const weeksInWords = (bars: (number | null)[], each: number, now: boolean) => `Days in ${each > 1 ? "every four weeks" : "each week"}: ${bars.map((n, i) => `${now && i === bars.length - 1 ? "this week until today " : ""}${n || "nothing recorded"}`).join(", ")}`;

/** On which days something was recorded, from the week `start` up to the `last`: a mark for each day of a short time, and a column of seven days for each week of a longer one. The `names` stand below. */
export function DaysRecorded({ dates, points, start, last, weeks, named = true, small, line }: { dates: string[]; points: Point[]; start: number; last: number; weeks: Weeks; named?: boolean; small?: boolean; line?: [Point, Point] }) {
  if (isDayByDay(weeks, start)) {
    const from = beginOf(weeks, start);
    const to = last === weeks.count ? weeks.today : weeks.sunday(last);
    const recorded = new Set(dates);
    const days = Array.from({ length: daysBetween(from, to) + 1 }, (_, i) => addDays(from, i));
    const names: Name[] = days.flatMap((day, at) => (day === weeks.today ? [{ at, text: "Today" }] : weekday(day) === 0 || at === 0 ? [{ at, text: dayAndMonth(day) }] : []));
    const marked = days.filter((day) => recorded.has(day));
    return <DayMarks label={`Recorded on ${marked.map(dayAndMonth).join(", ") || "no day"}`} marks={days.map((day) => recorded.has(day))} begins={days.flatMap((day, at) => (at > 0 && weekday(day) === 0 ? [at] : []))} names={named ? names : undefined} small={small} />;
  }
  const { bars, each, from } = columnsOf(points, weeks, start, last);
  /** Where a week stands among the columns. */
  const dot = ({ week, value }: Point) => ({ at: (week - from + 0.5) / each - 0.5, value });
  return (
    <Columns
      small={small}
      full={7}
      label={weeksInWords(bars, each, last === weeks.count)}
      groups={bars.map((n) => (n === null ? null : [{ n }]))}
      line={line && [dot(line[0]), dot(line[1])]}
      names={named ? namesBelow(weeks, start, last, { each, from }) : undefined}
    />
  );
}
