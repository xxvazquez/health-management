import { useMemo, useState } from "react";
import { AREAS } from "../areas";
import { Card, type Folding } from "../parts/Card";
import { Change, Went } from "../parts/Charts";
import { Icon } from "../parts/icons";
import { Quiet } from "../parts/Message";
import { lengthOf, periodText } from "../parts/period";
import type { OwnPeriod } from "../parts/PeriodChoice";
import { dayAndMonth } from "../time";
import { ExerciseIcon } from "../workout/ExerciseIcon";
import { rounded, unitOf, type Exercise, type Lift } from "../workout/workout";
import { ExerciseWeeks } from "./ExerciseWeeks";
import { trendOf } from "./statistics";
import { mostOfWeeks, within, type Weeks } from "./weeks";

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
  const [gained, lost] = [lines.some(({ trend }) => trend && trend.by > 0), lines.some(({ trend }) => trend && trend.by < 0)];
  const time = within(choice.period, periodText(choice.period));
  const opened = lines.find(({ exercise }) => exercise.id === open);
  return (
    <Card
      title={AREAS.workout.name}
      icon={AREAS.workout.icon}
      tone="workout"
      {...folding}
      note={
        (gained || lost) && (
          <>
            {gained && <Went up>{lost ? "gained" : `gained ${time}`}</Went>}
            {lost && <Went up={false}>{gained ? "lost" : `lost ${time}`}</Went>}
          </>
        )
      }
    >
      {lines.map(({ exercise, latest, points, trend }) => {
        const unit = unitOf(exercise.unit).short;
        return (
          <button key={exercise.id} className="exercise" aria-haspopup="dialog" aria-label={exercise.name} aria-describedby={`${exercise.id}-says`} onClick={() => setOpen(exercise.id)}>
            <ExerciseIcon name={exercise.name} size={20} />
            <span id={`${exercise.id}-says`}>
              {exercise.name}
              <small>
                {latest!.value} {unit} {latest!.week === weeks.count - 1 ? "last week" : `on ${dayAndMonth(latest!.day)}`}
              </small>
            </span>
            <span className={trend && trend.by < 0 ? "less" : undefined}>{trend && `${trend.by > 0 ? "+" : "−"}${rounded(Math.abs(trend.by))} ${unit}`}</span>
            <Icon name="next" size={16} />
            {points.length > 0 && <Change from={trend?.from.value ?? 1} to={trend?.to.value ?? 1} />}
          </button>
        );
      })}
      {!lines.length && <Quiet>No workouts recorded in these weeks</Quiet>}
      {opened && <ExerciseWeeks key={opened.exercise.id} {...opened} start={start} weeks={weeks} choice={choice} onClose={() => setOpen(null)} />}
    </Card>
  );
}
