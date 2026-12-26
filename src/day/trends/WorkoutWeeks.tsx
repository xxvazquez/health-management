import { useMemo, useState } from "react";
import { AREAS } from "../areas";
import { Card, type Folding } from "../parts/Card";
import { Amounts, Columns, Glance, Reading } from "../parts/Charts";
import { Icon } from "../parts/icons";
import { Quiet } from "../parts/Message";
import { lengthOf } from "../parts/period";
import type { OwnPeriod } from "../parts/PeriodChoice";
import { dayAndMonth, pastDay } from "../time";
import { ExerciseIcon } from "../workout/ExerciseIcon";
import { rounded, unitOf, type Exercise, type Lift } from "../workout/workout";
import { ExerciseWeeks } from "./ExerciseWeeks";
import { dot, trendOf } from "./statistics";
import { beginOf, datesOf, daysOfWeeks, lastOf, mostOfWeeks, monthsOf, whenOf, type Weeks } from "./weeks";

export type Choice = Parameters<typeof OwnPeriod>[0];

/** On how many days there was a workout, and how each exercise changed over the period, with its best. One opens to its weeks. */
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
          // The first day it was reached.
          const best = points.length > 1 ? points.reduce((a, b) => (b.value > a.value ? b : a)) : undefined;
          return { exercise, latest: all.at(-1), points, best, trend: trendOf(points.filter(({ week }) => week < weeks.count)) };
        })
        .filter(({ latest }) => latest),
    [exercises, lifts, weeks, start],
  );
  const names = monthsOf(weeks, start);
  // A day of an exercise that is archived by now was still a workout.
  const { total, bars, each, from } = useMemo(() => daysOfWeeks(lifts.map(({ date }) => date), weeks, start), [lifts, weeks, start]);
  const most = Math.max(...bars);
  const opened = lines.find(({ exercise }) => exercise.id === open);
  return (
    <Card title={AREAS.workout.name} icon={AREAS.workout.icon} tone="workout" {...folding}>
      {total > 0 && (
        <Amounts>
          <Reading value={`${total} ${total === 1 ? "day" : "days"}`} when={`with a workout, ${datesOf(weeks, start, weeks.count - 1)}`} />
          {bars.length > 1 && (
            <>
              <Columns label={`Days with a workout in ${each > 1 ? "every four weeks" : "each week"}, ${most} at most`} groups={bars.map((n) => (n ? [{ n }] : null))} />
              <p>
                <small>{pastDay(beginOf(weeks, from), weeks.today)}</small>
                <small>{each > 1 ? "every 4 weeks" : "each week"}, at most {most}</small>
                <small>{dayAndMonth(weeks.sunday(weeks.count - 1))}</small>
              </p>
            </>
          )}
        </Amounts>
      )}
      {lines.map(({ exercise, latest, points, best, trend }) => {
        const { short: unit, up, down, best: word } = unitOf(exercise.unit);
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
                {latest!.week === weeks.count ? "this week" : latest!.week === weeks.count - 1 ? "last week" : pastDay(latest!.day, weeks.today)}
                {best && (
                  <span>
                    {word} {best.value} {unit}, {pastDay(best.day, weeks.today)}
                  </span>
                )}
                {trend && (
                  <span>
                    {rounded(Math.abs(trend.by))} {unit} {trend.by > 0 ? up : down} {whenOf(trend, weeks)}
                  </span>
                )}
              </small>
            </span>
            <Icon name="next" size={16} />
            {points.length > 1 && <Glance dots={points.map(dot)} from={start} to={lastOf(points, weeks)} names={names} best={best && dot(best)} line={trend ? [dot(trend.from), dot(trend.to)] : undefined} />}
          </button>
        );
      })}
      {!lines.length && <Quiet>No workouts recorded in these weeks</Quiet>}
      {opened && <ExerciseWeeks key={opened.exercise.id} {...opened} start={start} weeks={weeks} choice={choice} onClose={() => setOpen(null)} />}
    </Card>
  );
}
