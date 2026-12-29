import { AREAS } from "../areas";
import { Card, type Folding } from "../parts/Card";
import { Dated, datedText, Marked } from "../parts/Dated";
import { AddRow } from "../parts/Row";
import { Things } from "../parts/Things";
import { ExerciseIcon } from "./ExerciseIcon";
import { daysBetween } from "../time";
import { useWorkout } from "./useWorkout";
import { amount, savedOn, type Exercise, type Lift } from "./workout";

/** The person's exercises, with the last weight before this day to start from. Those done on this day are marked, and open what was recorded. */
export function WorkoutCard({ day, exercises, today, done, onPick, onEdit, onTrends, folding }: { day: string; today: string; exercises: Exercise[]; done: Lift[]; onPick: (exercise: Exercise, lift?: Lift) => void; onEdit: () => void; onTrends: () => void; folding: Folding }) {
  const byId = (id: string) => exercises.find((exercise) => exercise.id === id)!;
  const { lifts } = useWorkout();
  const lift = (id: string) => done.find((one) => one.item_id === id);
  const before = (id: string) => (lift(id) ? undefined : lifts.filter((one) => one.item_id === id && one.date < day).at(-1));
  const about = (id: string) => {
    const [now, last] = [lift(id), before(id)];
    return now ? amount(now, byId(id)) : last && `last ${amount(last, byId(id))}, ${datedText(last.date, day)}`;
  };
  /** The weight and what stands behind it: the day of the last one in its column. That of this day has the hour it was saved. */
  const weight = (id: string) => {
    const one = lift(id) ?? before(id);
    return (
      one && (
        <span className="lifted">
          <span>{amount(one, byId(id))}</span> <span>·</span> {lift(id) ? <Marked date={day} today={today} clock={savedOn(one)} /> : <Dated date={one.date} day={day} />}
        </span>
      )
    );
  };
  /** An archived one still shows on a day it was done. */
  const offered = exercises.filter((exercise) => exercise.on || lift(exercise.id));
  /** The longest count of days in the rows that show one, for the width of its column. */
  const longest = Math.max(1, ...offered.map(({ id }) => (lift(id) ? undefined : before(id))).map((last) => (last ? daysBetween(last.date, day) : 1)));
  return (
    <Card title={AREAS.workout.name} icon={AREAS.workout.icon} tone="workout" onEdit={onEdit} onTrends={onTrends} {...folding}>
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
          onPick={(id) => onPick(byId(id), lift(id))}
        />
      ) : (
        <AddRow name="Add your exercises" onClick={onEdit} />
      )}
    </Card>
  );
}
