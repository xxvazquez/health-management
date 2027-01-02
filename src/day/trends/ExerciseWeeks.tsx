import { useState } from "react";
import { Footnote, Graph, Reading } from "../parts/Charts";
import { Quiet } from "../parts/Message";
import { OwnPeriod, PeriodChoice } from "../parts/PeriodChoice";
import { Sheet } from "../parts/Sheet";
import { pastDay } from "../time";
import { ExerciseIcon } from "../workout/ExerciseIcon";
import { unitOf, type Exercise } from "../workout/workout";
import { dot, type Point, type Trend } from "./statistics";
import { changeFrom, lastOf, monthsOf, type Weeks } from "./weeks";
import type { Choice } from "./WorkoutWeeks";

/** The most of each week for one exercise, what it was at first and the best of them. */
export function ExerciseWeeks({ exercise, points, trend, was, best, start, weeks, choice, onClose }: { exercise: Exercise; points: Point[]; trend: Trend | null; was: number | null; best?: Point & { day: string }; start: number; weeks: Weeks; choice: Choice; onClose: () => void }) {
  const [week, setWeek] = useState<number | null>(null);
  const { short: unit, best: word } = unitOf(exercise.unit);
  const dots = points.map(dot);
  const chosen = dots.find(({ at }) => at === week) ?? dots.at(-1);
  const when = (at: number) => pastDay(weeks.monday(at), weeks.today);
  return (
    <Sheet title={exercise.name} icon={<ExerciseIcon name={exercise.name} size={20} />} tone="workout" onClose={onClose}>
      <OwnPeriod {...choice} />
      <Reading value={chosen && `${chosen.value} ${unit}`} when={chosen && `week of ${when(chosen.at)}`}>
        <PeriodChoice {...choice} />
      </Reading>
      {best && (
        <Footnote>
          {was !== null && <span>{changeFrom(`${was} ${unit}`, trend!, weeks)}</span>}
          <span>
            {word} {best.value} {unit}, {pastDay(best.day, weeks.today)}
          </span>
        </Footnote>
      )}
      {chosen ? (
        <Graph label={`${exercise.name}, the most of each week`} dots={dots} from={start} to={lastOf(points, weeks)} names={monthsOf(weeks, start)} line={trend ? [dot(trend.from), dot(trend.to)] : undefined} chosen={chosen} says={`${chosen.value} ${unit}, week of ${when(chosen.at)}`} onChoose={({ at }) => setWeek(at)} />
      ) : (
        <Quiet>Nothing recorded in this period</Quiet>
      )}
    </Sheet>
  );
}
