import { Picture } from "../parts/pictures";
import { Amounts, Columns, Footnote, named, Reading } from "../parts/Charts";
import { OwnPeriod, PeriodChoice } from "../parts/PeriodChoice";
import { Section } from "../parts/Section";
import { Sheet } from "../parts/Sheet";
import { dayAndMonth, pastDay, WEEKDAYS } from "../time";
import { columnsOf, type Days } from "./routines";
import { planOf } from "./shares";
import { beginOf, lastOf, type Weeks } from "./weeks";
import type { Choice } from "./WorkoutWeeks";
import { some } from "../../../supabase/functions/_shared/records";

export const FULL = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

/** With `now` the last one is the week that isn't over. */
export const weeksInWords = (bars: (number | null)[], each: number, now: boolean) => `Days in ${each > 1 ? "every four weeks" : "each week"}: ${bars.map((n, i) => `${now && i === bars.length - 1 ? "this week until today " : ""}${n ?? "nothing recorded"}`).join(", ")}`;

/** On how many days of each week one routine was done, out of seven, and on which. */
export function RoutineWeeks({ task, points, whole, weekdays, usual, says, start, weeks, choice, onClose }: Days & { says: string; start: number; weeks: Weeks; choice: Choice; onClose: () => void }) {
  const last = lastOf(points, weeks);
  const now = last === weeks.count;
  const { bars, each, from } = columnsOf(points, weeks, start, last);
  const span = usual && (usual.low < usual.high ? `mostly ${usual.low}–${usual.high}` : "in most weeks");
  return (
    <Sheet title={task.name} icon={<Picture icon={task.icon ?? null} name={task.name} size={20} />} tone="routines" onClose={onClose}>
      <OwnPeriod {...choice} />
      <Reading value={says} when={span ?? `in ${some(points.length, "week")}`}>
        <PeriodChoice {...choice} />
      </Reading>
      <Footnote>
        <span>planned {planOf(task)}</span>
        <span>
          {some(points.length, "week")} recorded
        </span>
      </Footnote>
      <Amounts>
        <Columns full={7} label={weeksInWords(bars, each, now)} groups={bars.map((n) => (n === null ? null : [{ n }]))} />
        <p>
          <small>{pastDay(beginOf(weeks, from), weeks.today)}</small>
          <small>{each > 1 ? "a usual week of every 4" : "days in each week"}, out of 7</small>
          <small>{dayAndMonth(now ? weeks.today : weeks.sunday(last))}</small>
        </p>
      </Amounts>
      {whole.length > 0 && (
        <Section heading="By weekday">
          <Columns full={whole.length} label={weekdays.map((n, day) => `${FULL[day]} ${n}`).join(", ")} groups={weekdays.map((n) => (n ? [{ n }] : null))} names={named(WEEKDAYS)} />
          <Footnote>
            <span>
              out of {some(whole.length, "week")}
            </span>
          </Footnote>
        </Section>
      )}
    </Sheet>
  );
}
