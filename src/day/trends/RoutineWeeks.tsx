import type { ReactNode } from "react";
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
import { barsOf, changeFrom, type Weeks } from "./weeks";
import type { Choice } from "./WorkoutWeeks";
import { some } from "../../../supabase/functions/_shared/records";

export const FULL = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

/** On which days something was recorded, or on how many of each week, large. */
export function DaysOfWeeks({ dates, points, start, weeks }: { dates: string[]; points: Point[]; start: number; weeks: Weeks }) {
  const short = isDayByDay(weeks, start);
  return (
    <Amounts>
      <DaysRecorded {...{ dates, points, start, weeks }} />
      {!short && (
        <p>
          <small>{barsOf(weeks, start).each > 1 ? "A usual week of every 4" : "Days in each week"}, out of 7</small>
        </p>
      )}
    </Amounts>
  );
}

/** How often something was recorded on each weekday, out of so many weeks. */
export const ByWeekday = ({ days, out, children }: { days: number[]; out: number; children: ReactNode }) => (
  <Section heading="By weekday">
    <Columns full={out} label={days.map((n, day) => `${FULL[day]} ${n}`).join(", ")} groups={days.map((n) => [{ n }])} names={named(WEEKDAYS)} />
    <Footnote>{children}</Footnote>
  </Section>
);

/** On how many days of each week one routine was done, out of seven, and on which. */
export function RoutineWeeks({ task, dates, points, whole, weekdays, usual, trend, says, start, weeks, choice, onClose }: Days & { says: string; start: number; weeks: Weeks; choice: Choice; onClose: () => void }) {
  const [was, level] = trend ? levelsOf(trend) : [];
  const change = trend && was !== level && changeFrom(`${was}`, trend, weeks);
  const span = usual && (usual.low < usual.high ? `mostly ${usual.low}–${usual.high}` : "in most weeks");
  const recorded = `in ${some(points.length, "week")}`;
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
      <DaysOfWeeks dates={dates} points={points} start={start} weeks={weeks} />
      {whole.length > 0 && (
        <ByWeekday days={weekdays} out={whole.length}>
          out of {some(whole.length, "earlier week")}
        </ByWeekday>
      )}
    </Sheet>
  );
}
