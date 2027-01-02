import { Columns, DayMarks, type Name } from "../parts/Charts";
import { addDays, dayAndMonth, daysBetween, weekday } from "../time";
import { columnsOf } from "./routines";
import type { Point } from "./statistics";
import { beginOf, namesBelow, type Weeks } from "./weeks";

/** Up to this many weeks every day has a mark of its own. With more of them each week is a column. */
export const DAY_BY_DAY = 5;
export const isDayByDay = (weeks: Weeks, start: number) => weeks.count - start <= DAY_BY_DAY;

const weeksInWords = (bars: (number | null)[], each: number) => `Days in ${each > 1 ? "every four weeks" : "each week"}: ${bars.map((n) => n || "nothing recorded").join(", ")}`;

/** On which days something was recorded, from the week `start` up to today: a mark for each day of a short time, and a column of seven days for each week of a longer one. The `names` stand below. */
export function DaysRecorded({ dates, points, start, weeks, named = true, small, line }: { dates: string[]; points: Point[]; start: number; weeks: Weeks; named?: boolean; small?: boolean; line?: [Point, Point] }) {
  if (isDayByDay(weeks, start)) {
    const from = beginOf(weeks, start);
    const recorded = new Set(dates);
    const days = Array.from({ length: daysBetween(from, weeks.today) + 1 }, (_, i) => addDays(from, i));
    // One week has nothing to be kept apart from.
    const mondays = days.length > 7 ? days.flatMap((day, at) => (at > 0 && weekday(day) === 0 ? [at] : [])) : [];
    const names: Name[] = days.flatMap((day, at) => (day === weeks.today ? [{ at, text: "Today" }] : at === 0 || mondays.includes(at) ? [{ at, text: dayAndMonth(day) }] : []));
    const marked = days.filter((day) => recorded.has(day));
    return <DayMarks label={`Recorded on ${marked.map(dayAndMonth).join(", ") || "no day"}`} marks={days.map((day) => recorded.has(day))} begins={mondays} names={named ? names : undefined} small={small} />;
  }
  const { bars, each, from } = columnsOf(points, weeks, start);
  /** Where a week stands among the columns. */
  const dot = ({ week, value }: Point) => ({ at: (week - from + 0.5) / each - 0.5, value });
  return (
    <Columns
      small={small}
      full={7}
      label={weeksInWords(bars, each)}
      groups={bars.map((n) => (n === null ? null : [{ n }]))}
      line={line && [dot(line[0]), dot(line[1])]}
      names={named ? namesBelow(weeks, start, { each, from }) : undefined}
    />
  );
}
