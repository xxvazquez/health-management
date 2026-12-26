import { useState } from "react";
import { Graph } from "../parts/Charts";
import { Quiet } from "../parts/Message";
import { OwnPeriod, PeriodChoice } from "../parts/PeriodChoice";
import { Sheet, useBackCloses } from "../parts/Sheet";
import { addMonths, dayAndMonth, daysBetween, write } from "../time";
import { ExerciseIcon } from "../workout/ExerciseIcon";
import { unitOf, type Exercise } from "../workout/workout";
import type { Point, Trend } from "./statistics";
import type { Weeks } from "./weeks";
import type { Choice } from "./WorkoutWeeks";

/** The months where they begin, only as many as have room, and the year in place of January once there are several. */
function monthsOf(weeks: Weeks, start: number) {
  const count = weeks.count - start;
  const every = count > 120 ? 12 : count > 60 ? 4 : count > 30 ? 2 : 1;
  const names: { at: number; text: string }[] = [];
  for (let month = addMonths(weeks.monday(start).slice(0, 7), 1); `${month}-01` <= weeks.monday(weeks.count - 1); month = addMonths(month, 1)) {
    const n = Number(month.slice(5)) - 1;
    if (n % every === 0) names.push({ at: daysBetween(weeks.monday(0), `${month}-01`) / 7, text: count > 60 && n === 0 ? month.slice(0, 4) : write(`${month}-01`, { month: "short" }) });
  }
  return names;
}

/** The most of each week for one exercise. */
export function ExerciseWeeks({ exercise, points, trend, start, weeks, choice, onClose }: { exercise: Exercise; points: Point[]; trend: Trend | null; start: number; weeks: Weeks; choice: Choice; onClose: () => void }) {
  const [week, setWeek] = useState<number | null>(null);
  useBackCloses(true, () => (onClose(), true));
  const unit = unitOf(exercise.unit).short;
  const dots = points.map(({ week: at, value }) => ({ at, value }));
  const chosen = dots.find(({ at }) => at === week) ?? dots.at(-1);
  const when = (at: number) => (weeks.count - start > 52 ? write(weeks.monday(at), { day: "numeric", month: "short", year: "numeric" }) : dayAndMonth(weeks.monday(at)));
  const dot = ({ week: at, value }: Point) => ({ at, value });
  return (
    <Sheet title={exercise.name} icon={<ExerciseIcon name={exercise.name} size={20} />} tone="workout" onClose={onClose}>
      <OwnPeriod {...choice} />
      <div className="reading">
        <p>
          {chosen && (
            <>
              {chosen.value} {unit} <small>· week of {when(chosen.at)}</small>
            </>
          )}
        </p>
        <PeriodChoice {...choice} />
      </div>
      {chosen ? (
        <Graph label={`${exercise.name}, the most of each week`} dots={dots} from={start} to={weeks.count - 1} names={monthsOf(weeks, start)} line={trend ? [dot(trend.from), dot(trend.to)] : undefined} chosen={chosen} says={`${chosen.value} ${unit}, week of ${when(chosen.at)}`} onChoose={({ at }) => setWeek(at)} />
      ) : (
        <Quiet>Nothing recorded in this period</Quiet>
      )}
    </Sheet>
  );
}
