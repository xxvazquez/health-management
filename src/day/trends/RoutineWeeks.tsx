import { Picture } from "../parts/pictures";
import { Amounts, Columns, Footnote, named, Reading } from "../parts/Charts";
import { OwnPeriod, PeriodChoice } from "../parts/PeriodChoice";
import { Section } from "../parts/Section";
import { Sheet } from "../parts/Sheet";
import { WEEKDAYS } from "../time";
import { columnsOf, levelsOf, type Days } from "./routines";
import { planOf } from "./shares";
import type { Point } from "./statistics";
import { changeFrom, lastOf, namesBelow, type Weeks } from "./weeks";
import type { Choice } from "./WorkoutWeeks";
import { some } from "../../../supabase/functions/_shared/records";

export const FULL = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

/** With `now` the last one is the week that isn't over. */
export const weeksInWords = (bars: (number | null)[], each: number, now: boolean) => `Days in ${each > 1 ? "every four weeks" : "each week"}: ${bars.map((n, i) => `${now && i === bars.length - 1 ? "this week until today " : ""}${n ?? "nothing recorded"}`).join(", ")}`;

/** On how many days of each week something was recorded, out of seven. */
export function DaysOfWeeks({ points, start, weeks }: { points: Point[]; start: number; weeks: Weeks }) {
  const last = lastOf(points, weeks);
  const now = last === weeks.count;
  const { bars, each, from } = columnsOf(points, weeks, start, last);
  return (
    <Amounts>
      <Columns full={7} label={weeksInWords(bars, each, now)} groups={bars.map((n) => (n === null ? null : [{ n }]))} names={namesBelow(weeks, start, last, { each, from })} />
      <p>
        <small>{each > 1 ? "A usual week of every 4" : "Days in each week"}, out of 7</small>
        {now && <small>This week only until today</small>}
      </p>
    </Amounts>
  );
}

/** On how many days of each week one routine was done, out of seven, and on which. */
export function RoutineWeeks({ task, points, whole, weekdays, usual, trend, says, start, weeks, choice, onClose }: Days & { says: string; start: number; weeks: Weeks; choice: Choice; onClose: () => void }) {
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
      <DaysOfWeeks points={points} start={start} weeks={weeks} />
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
