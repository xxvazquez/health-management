import { Picture } from "../parts/pictures";
import { Amounts, Columns, Footnote, named, Reading } from "../parts/Charts";
import { OwnPeriod, PeriodChoice } from "../parts/PeriodChoice";
import { Section } from "../parts/Section";
import { Sheet } from "../parts/Sheet";
import { WEEKDAYS } from "../time";
import { DaysRecorded, isDayByDay } from "./DaysRecorded";
import { levelsOf, type Days } from "./routines";
import { planOf } from "./shares";
import type { Point } from "./statistics";
import { barsOf, changeFrom, lastOf, UNTIL_TODAY, type Weeks } from "./weeks";
import type { Choice } from "./WorkoutWeeks";
import { some } from "../../../supabase/functions/_shared/records";

export const FULL = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

/** On which days something was recorded, or on how many of each week, large. */
export function DaysOfWeeks({ dates, points, start, last, weeks }: { dates: string[]; points: Point[]; start: number; last: number; weeks: Weeks }) {
  const short = isDayByDay(weeks, start);
  return (
    <Amounts>
      <DaysRecorded {...{ dates, points, start, last, weeks }} />
      {!short && (
        <p>
          <small>{barsOf(weeks, start).each > 1 ? "A usual week of every 4" : "Days in each week"}, out of 7</small>
          {last === weeks.count && <small>{UNTIL_TODAY}</small>}
        </p>
      )}
    </Amounts>
  );
}

/** On how many days of each week one routine was done, out of seven, and on which. */
export function RoutineWeeks({ task, dates, points, whole, weekdays, usual, trend, says, start, weeks, choice, onClose }: Days & { says: string; start: number; weeks: Weeks; choice: Choice; onClose: () => void }) {
  const last = lastOf(points, weeks);
  const now = last === weeks.count;
  const [was, level] = trend ? levelsOf(trend) : [];
  const change = trend && was !== level && changeFrom(`${was}`, trend, weeks);
  const span = usual && (usual.low < usual.high ? `mostly ${usual.low}–${usual.high}` : "in most weeks");
  const before = some(points.length - (now ? 1 : 0), "week");
  const recorded = !now ? `in ${before}` : points.length > 1 ? `in ${before} and this one` : "this week";
  return (
    <Sheet title={task.name} icon={<Picture icon={task.icon ?? null} name={task.name} size={20} />} tone="routines" onClose={onClose}>
      <OwnPeriod {...choice} />
      <Reading value={says} when={change ? undefined : (span ?? recorded)}>
        <PeriodChoice {...choice} />
      </Reading>
      <Footnote>
        {change && <span>{change}</span>}
        <span>planned {planOf(task)}</span>
        {span && !change && <span>{recorded}</span>}
      </Footnote>
      <DaysOfWeeks dates={dates} points={points} start={start} last={last} weeks={weeks} />
      {whole.length > 0 && (
        <Section heading="By weekday">
          <Columns full={whole.length} label={weekdays.map((n, day) => `${FULL[day]} ${n}`).join(", ")} groups={weekdays.map((n) => (n ? [{ n }] : null))} names={named(WEEKDAYS)} />
          <Footnote>
            <span>
              out of {some(whole.length, "finished week")}
            </span>
          </Footnote>
        </Section>
      )}
    </Sheet>
  );
}
