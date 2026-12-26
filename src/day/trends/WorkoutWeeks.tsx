import { useMemo, useState } from "react";
import { AREAS } from "../areas";
import { Card, type Folding } from "../parts/Card";
import { Glance } from "../parts/Charts";
import { Icon } from "../parts/icons";
import { Quiet } from "../parts/Message";
import { lengthOf } from "../parts/period";
import type { OwnPeriod } from "../parts/PeriodChoice";
import { pastDay } from "../time";
import { ExerciseIcon } from "../workout/ExerciseIcon";
import { rounded, unitOf, type Exercise, type Lift } from "../workout/workout";
import { ExerciseWeeks } from "./ExerciseWeeks";
import { dot, trendOf } from "./statistics";
import { mostOfWeeks, monthsOf, whenOf, type Weeks } from "./weeks";

export type Choice = Parameters<typeof OwnPeriod>[0];

/** How each exercise changed over the period. One opens to its weeks. */
export function WorkoutWeeks({ exercises, lifts, weeks, choice, folding }: { exercises: Exercise[]; lifts: Lift[]; weeks: Weeks; choice: Choice; folding: Folding }) {
  const [open, setOpen] = useState<string | null>(null);
  const start = weeks.count - lengthOf(choice.period, weeks.count);
  const lines = useMemo(
    () =>
      exercises
        .filter(({ on }) => on)
        .map((exercise) => {
          const all = mostOfWeeks(lifts.filter((lift) => lift.item_id === exercise.id), weeks);
          const points = all.filter(({ week }) => week >= start);
          return { exercise, latest: all.at(-1), points, trend: trendOf(points) };
        })
        .filter(({ latest }) => latest),
    [exercises, lifts, weeks, start],
  );
  const names = monthsOf(weeks, start);
  const opened = lines.find(({ exercise }) => exercise.id === open);
  return (
    <Card title={AREAS.workout.name} icon={AREAS.workout.icon} tone="workout" {...folding}>
      {lines.map(({ exercise, latest, points, trend }) => {
        const { short: unit, up, down } = unitOf(exercise.unit);
        return (
          <button key={exercise.id} className="exercise" aria-haspopup="dialog" aria-label={exercise.name} aria-describedby={`${exercise.id}-says`} onClick={() => setOpen(exercise.id)}>
            <ExerciseIcon name={exercise.name} size={20} />
            <span id={`${exercise.id}-says`}>
              <b>
                {exercise.name}
                <strong>
                  {latest!.value} {unit}
                </strong>
              </b>
              <small>
                {latest!.week === weeks.count - 1 ? "last week" : pastDay(latest!.day, weeks.today)}
                {trend && (
                  <span>
                    {rounded(Math.abs(trend.by))} {unit} {trend.by > 0 ? up : down} {whenOf(trend, weeks)}
                  </span>
                )}
              </small>
            </span>
            <Icon name="next" size={16} />
            {points.length > 1 && <Glance dots={points.map(dot)} from={start} to={weeks.count - 1} names={names} line={trend ? [dot(trend.from), dot(trend.to)] : undefined} />}
          </button>
        );
      })}
      {!lines.length && <Quiet>No workouts recorded in these weeks</Quiet>}
      {opened && <ExerciseWeeks key={opened.exercise.id} {...opened} start={start} weeks={weeks} choice={choice} onClose={() => setOpen(null)} />}
    </Card>
  );
}
