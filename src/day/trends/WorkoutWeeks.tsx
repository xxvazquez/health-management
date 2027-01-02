import { useMemo, useState } from "react";
import { AREAS } from "../areas";
import { FEW, ShowAll } from "../parts/Button";
import { Card, type Folding } from "../parts/Card";
import { Amounts, Columns, Glance, Reading } from "../parts/Charts";
import { Quiet } from "../parts/Message";
import { lengthOf } from "../parts/period";
import type { OwnPeriod } from "../parts/PeriodChoice";
import { Section } from "../parts/Section";
import { Told } from "../parts/Told";
import { pastDay } from "../time";
import { ExerciseIcon } from "../workout/ExerciseIcon";
import { unitOf, type Exercise, type Lift } from "../workout/workout";
import { ExerciseWeeks } from "./ExerciseWeeks";
import { dot, trendsOf } from "./statistics";
import { beganAt, beginOf, changeFrom, daysOfWeeks, isOver, lastWhen, mostOfWeeks, monthsOf, spanOfWeeks, type Weeks } from "./weeks";
import { some } from "../../../supabase/functions/_shared/records";

export type Choice = Parameters<typeof OwnPeriod>[0];

/** On how many days there was a workout, and how each exercise changed over the period. One opens to its weeks and its best. */
export function WorkoutWeeks({ exercises, lifts, weeks, choice, folding }: { exercises: Exercise[]; lifts: Lift[]; weeks: Weeks; choice: Choice; folding: Folding }) {
  const [open, setOpen] = useState<string | null>(null);
  const [whole, setWhole] = useState(false);
  const start = weeks.count - lengthOf(choice.period, weeks.count);
  const lines = useMemo(() => {
    const own = exercises
      .filter(({ on }) => on)
      .map((exercise) => {
        const own = lifts.filter((lift) => lift.item_id === exercise.id);
        const all = mostOfWeeks(own, weeks);
        const points = all.filter(({ week }) => week >= start);
        return { exercise, lifts: own, latest: all.at(-1), points };
      })
      .filter(({ latest }) => latest);
    const trends = trendsOf(own.map(({ points }) => points.filter(({ week }) => isOver(weeks, week))));
    return own.map((one, i) => ({ ...one, trend: trends[i], was: beganAt(one.points, trends[i]) }));
  }, [exercises, lifts, weeks, start]);
  const shown = whole ? lines : lines.slice(0, FEW);
  /** The last graph has the months of all of them below it. */
  const named = shown.findLast(({ points }) => points.length > 1)?.exercise.id;
  // A day of an exercise that is archived by now was still a workout.
  const { total, bars, each, from } = useMemo(() => daysOfWeeks(lifts.map(({ date }) => date), weeks, start), [lifts, weeks, start]);
  const most = Math.max(...bars);
  const opened = lines.find(({ exercise }) => exercise.id === open);
  return (
    <Card title={AREAS.workout.name} icon={AREAS.workout.icon} tone="workout" {...folding}>
      {total > 0 && (
        <Amounts>
          <Reading value={some(total, "day")} when={`with a workout, ${spanOfWeeks(weeks, start)}`} />
          {bars.length > 1 && (
            <>
              <Columns label={`Days with a workout in ${each > 1 ? "every four weeks" : "each week"}, ${most} at most`} groups={bars.map((n) => (n ? [{ n }] : null))} />
              <p>
                <small>{pastDay(beginOf(weeks, from), weeks.today)}</small>
                <small>{each > 1 ? "every 4 weeks" : "each week"}, at most {most}</small>
                <small>Today</small>
              </p>
            </>
          )}
        </Amounts>
      )}
      {lines.length > 0 && (
        <Section heading="Exercises" keep="trends workout" end={<ShowAll count={lines.length} whole={whole} onTurn={setWhole} />}>
          {shown.map(({ exercise, latest, points, trend, was }) => {
            const unit = unitOf(exercise.unit).short;
            const change = was !== null && changeFrom(`${was} ${unit}`, trend!, weeks, true);
            const said = [lastWhen(latest!, weeks), change].filter((one) => typeof one === "string");
            return (
              <Told
                key={exercise.id}
                id={exercise.id}
                icon={<ExerciseIcon name={exercise.name} size={20} />}
                name={exercise.name}
                value={`${latest!.value} ${unit}`}
                onOpen={() => setOpen(exercise.id)}
                note={said.length > 0 && said.map((one) => <span key={one}>{one}</span>)}
              >
                {points.length > 1 && <Glance dots={points.map(dot)} from={start} to={weeks.count - 1} names={exercise.id === named ? monthsOf(weeks, start) : undefined} line={trend ? [dot(trend.from), dot(trend.to)] : undefined} />}
              </Told>
            );
          })}
        </Section>
      )}
      {!lines.length && <Quiet>No workouts recorded in these weeks</Quiet>}
      {opened && <ExerciseWeeks key={opened.exercise.id} {...opened} start={start} weeks={weeks} choice={choice} onClose={() => setOpen(null)} />}
    </Card>
  );
}
