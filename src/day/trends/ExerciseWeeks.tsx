import { useState, type ReactNode } from "react";
import { Footnote, Graph, Reading } from "../parts/Charts";
import { Quiet } from "../parts/Message";
import { OwnPeriod, PeriodChoice } from "../parts/PeriodChoice";
import { Section } from "../parts/Section";
import { Sheet } from "../parts/Sheet";
import { pastDay } from "../time";
import { ExerciseIcon } from "../workout/ExerciseIcon";
import { extrasOf, liftsIn, unitTitle, unitOf, type Exercise, type Lift } from "../workout/workout";
import { dot, type Trend } from "./statistics";
import { beginOf, changeFrom, monthsOf, mostOfWeeks, type Weeks } from "./weeks";
import type { Choice } from "./WorkoutWeeks";

type Points = ReturnType<typeof mostOfWeeks>;
interface Looked {
  name: string;
  start: number;
  weeks: Weeks;
}

/** The most of each week in one unit, what it was at first and the best of them. `children` stands beside the number. */
function Most({ name, unit, points, trend, was = null, start, weeks, children }: Looked & { unit: string; points: Points; trend?: Trend | null; was?: number | null; children?: ReactNode }) {
  const [week, setWeek] = useState<number | null>(null);
  const { short, best: word } = unitOf(unit);
  const dots = points.map(dot);
  const chosen = dots.find(({ at }) => at === week) ?? dots.at(-1);
  // The first day it was reached.
  const best = points.length > 1 ? points.reduce((a, b) => (b.value > a.value ? b : a)) : undefined;
  const when = (at: number) => pastDay(beginOf(weeks, at), weeks.today);
  return (
    <>
      <Reading value={chosen && `${chosen.value} ${short}`} when={chosen && `week of ${when(chosen.at)}`}>
        {children}
      </Reading>
      {best && (
        <Footnote>
          {was !== null && <span>{changeFrom(`${was} ${short}`, trend!, weeks)}</span>}
          <span>
            {word} {best.value} {short}, {pastDay(best.day, weeks.today)}
          </span>
        </Footnote>
      )}
      {chosen ? (
        <Graph label={`${name}, the most of each week`} dots={dots} from={start} to={weeks.count - 1} names={monthsOf(weeks, start)} line={trend ? [dot(trend.from), dot(trend.to)] : undefined} chosen={chosen} says={`${chosen.value} ${short}, week of ${when(chosen.at)}`} onChoose={({ at }) => setWeek(at)} />
      ) : (
        <Quiet>Nothing recorded in this period</Quiet>
      )}
    </>
  );
}

/** The weeks of one exercise, and below them those of whatever else was recorded with it in this period, each under its own heading. Only its main number has a change told. */
export function ExerciseWeeks({ exercise, lifts, points, trend, was, start, weeks, choice, onClose }: { exercise: Exercise; lifts: Lift[]; points: Points; trend: Trend | null; was: number | null; start: number; weeks: Weeks; choice: Choice; onClose: () => void }) {
  const extras = extrasOf(exercise, lifts)
    .map((unit) => ({ unit, points: mostOfWeeks(liftsIn(lifts, unit), weeks).filter(({ week }) => week >= start) }))
    .filter(({ points }) => points.length);
  return (
    <Sheet title={exercise.name} icon={<ExerciseIcon name={exercise.name} size={20} />} tone="workout" onClose={onClose}>
      <OwnPeriod {...choice} />
      <Most name={exercise.name} unit={exercise.unit} {...{ points, trend, was, start, weeks }}>
        <PeriodChoice {...choice} />
      </Most>
      {extras.map(({ unit, points }) => (
        <Section key={unit} heading={unitTitle(unit)}>
          <Most name={`${exercise.name}, ${unitTitle(unit)}`} {...{ unit, points, start, weeks }} />
        </Section>
      ))}
    </Sheet>
  );
}
