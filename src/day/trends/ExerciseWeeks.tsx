import { useState } from "react";
import { Graph, Reading } from "../parts/Charts";
import { Quiet } from "../parts/Message";
import { OwnPeriod, PeriodChoice } from "../parts/PeriodChoice";
import { Sheet, useBackCloses } from "../parts/Sheet";
import { pastDay } from "../time";
import { ExerciseIcon } from "../workout/ExerciseIcon";
import { unitOf, type Exercise } from "../workout/workout";
import { dot, type Point, type Trend } from "./statistics";
import { monthsOf, type Weeks } from "./weeks";
import type { Choice } from "./WorkoutWeeks";

/** The most of each week for one exercise. */
export function ExerciseWeeks({ exercise, points, trend, start, weeks, choice, onClose }: { exercise: Exercise; points: Point[]; trend: Trend | null; start: number; weeks: Weeks; choice: Choice; onClose: () => void }) {
  const [week, setWeek] = useState<number | null>(null);
  useBackCloses(true, () => (onClose(), true));
  const unit = unitOf(exercise.unit).short;
  const dots = points.map(dot);
  const chosen = dots.find(({ at }) => at === week) ?? dots.at(-1);
  const when = (at: number) => pastDay(weeks.monday(at), weeks.today);
  return (
    <Sheet title={exercise.name} icon={<ExerciseIcon name={exercise.name} size={20} />} tone="workout" onClose={onClose}>
      <OwnPeriod {...choice} />
      <Reading value={chosen && `${chosen.value} ${unit}`} when={chosen && `week of ${when(chosen.at)}`}>
        <PeriodChoice {...choice} />
      </Reading>
      {chosen ? (
        <Graph label={`${exercise.name}, the most of each week`} dots={dots} from={start} to={weeks.count - 1} names={monthsOf(weeks, start)} line={trend ? [dot(trend.from), dot(trend.to)] : undefined} chosen={chosen} says={`${chosen.value} ${unit}, week of ${when(chosen.at)}`} onChoose={({ at }) => setWeek(at)} />
      ) : (
        <Quiet>Nothing recorded in this period</Quiet>
      )}
    </Sheet>
  );
}
