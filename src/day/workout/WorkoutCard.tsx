import type { ReactNode } from "react";
import { AREAS } from "../areas";
import { Card, type Folding } from "../parts/Card";
import { Dated, datedText } from "../parts/Dated";
import { Icon } from "../parts/icons";
import { AddRow } from "../parts/Row";
import { Things } from "../parts/Things";
import { ExerciseIcon } from "./ExerciseIcon";
import { daysBetween } from "../time";
import { useWorkout } from "./useWorkout";
import { amount, type Exercise, type Lift } from "./workout";

/** The person's exercises, with the last weight before this day to start from. Those done on this day are marked, and open what was recorded. */
export function WorkoutCard({ week, day, exercises, done, onPick, onEdit, onTrends, folding }: { week: ReactNode; day: string; exercises: Exercise[]; done: Lift[]; onPick: (exercise: Exercise, lift?: Lift) => void; onEdit: () => void; onTrends: () => void; folding: Folding }) {
  const byId = (id: string) => exercises.find((exercise) => exercise.id === id)!;
  const { lifts } = useWorkout();
  const lift = (id: string) => done.find((one) => one.item_id === id);
  const before = (id: string) => (lift(id) ? undefined : lifts.filter((one) => one.item_id === id && one.date < day).at(-1));
  const about = (id: string) => {
    const [now, last] = [lift(id), before(id)];
    return now ? amount(now, byId(id)) : last && `last ${amount(last, byId(id))}, ${datedText(last.date, day)}`;
  };
  /** The weight and what stands behind it, the day of the last one in its column, or right beside it a tick for one of this day. */
  const weight = (id: string) => {
    const one = lift(id) ?? before(id);
    return (
      one && (
        <span className="lifted">
          <span>{amount(one, byId(id))}</span> {lift(id) ? <Icon name="done" /> : <><span>·</span> <Dated date={one.date} day={day} /></>}
        </span>
      )
    );
  };
  const offered = exercises.filter((exercise) => exercise.on);
  /** The longest count of days, for the width of its column. */
  const longest = Math.max(1, ...offered.map(({ id }) => before(id)).map((last) => (last ? daysBetween(last.date, day) : 1)));
  return (
    <Card title={AREAS.workout.name} icon={AREAS.workout.icon} tone="workout" onEdit={onEdit} onTrends={onTrends} {...folding}>
      {week}
      {offered.length > 0 ? (
        <Things
          heading="Log"
          label="Exercises"
          keep="workout log"
          words={offered.map((exercise) => exercise.id)}
          chosen={done.map((one) => one.item_id)}
          name={(id) => byId(id).name}
          about={about}
          icon={(id) => <ExerciseIcon name={byId(id).name} />}
          last={weight}
          days={longest}
          answer={() => null}
          onPick={(id) => onPick(byId(id), lift(id))}
        />
      ) : (
        <AddRow name="Add your exercises" onClick={onEdit} />
      )}
    </Card>
  );
}
