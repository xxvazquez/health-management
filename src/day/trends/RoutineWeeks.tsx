import { Picture } from "../parts/pictures";
import { Amounts, Columns, Footnote, named, Reading } from "../parts/Charts";
import { OwnPeriod, PeriodChoice } from "../parts/PeriodChoice";
import { Section } from "../parts/Section";
import { Sheet } from "../parts/Sheet";
import { dayAndMonth, pastDay, WEEKDAYS } from "../time";
import { columnsOf, type Days, type Odd } from "./routines";
import { planOf } from "./shares";
import { beginOf, type Weeks } from "./weeks";
import type { Choice } from "./WorkoutWeeks";

export const FULL = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

export const weeksInWords = (bars: (number | null)[], each: number) => `Days in ${each > 1 ? "every four weeks" : "each week"}: ${bars.map((n) => n ?? "nothing recorded").join(", ")}`;
export const oddly = ({ day, more }: Odd) => `${more ? "Most" : "Least"} on ${FULL[day]}`;

/** On how many days of each week one routine was done, out of seven, and on which. */
export function RoutineWeeks({ task, points, whole, weekdays, usual, says, odd, start, weeks, choice, onClose }: Days & { says: string; odd: Odd | null; start: number; weeks: Weeks; choice: Choice; onClose: () => void }) {
  const { bars, each, from } = columnsOf(points, weeks, start);
  const span = usual && (usual.low < usual.high ? `mostly ${usual.low}–${usual.high}` : "in most weeks");
  return (
    <Sheet title={task.name} icon={<Picture icon={task.icon ?? null} name={task.name} size={20} />} tone="routines" onClose={onClose}>
      <OwnPeriod {...choice} />
      <Reading value={says} when={span ?? `in ${points.length} ${points.length === 1 ? "week" : "weeks"}`}>
        <PeriodChoice {...choice} />
      </Reading>
      <Footnote>
        <span>planned {planOf(task)}</span>
        <span>
          {points.length} {points.length === 1 ? "week" : "weeks"} recorded
        </span>
      </Footnote>
      <Amounts>
        <Columns full={7} label={weeksInWords(bars, each)} groups={bars.map((n) => (n === null ? null : [{ n }]))} />
        <p>
          <small>{pastDay(beginOf(weeks, from), weeks.today)}</small>
          <small>{each > 1 ? "a usual week of every 4" : "days in each week"}, out of 7</small>
          <small>{dayAndMonth(weeks.sunday(weeks.count - 1))}</small>
        </p>
      </Amounts>
      {whole.length > 0 && (
        <Section heading="By weekday">
          <Columns full={whole.length} label={weekdays.map((n, day) => `${FULL[day]} ${n}`).join(", ")} groups={weekdays.map((n) => (n ? [{ n }] : null))} names={named(WEEKDAYS)} />
          <Footnote>
            {odd && <span>{oddly(odd)}</span>}
            <span>
              out of {whole.length} {whole.length === 1 ? "week" : "weeks"}
            </span>
          </Footnote>
        </Section>
      )}
    </Sheet>
  );
}
