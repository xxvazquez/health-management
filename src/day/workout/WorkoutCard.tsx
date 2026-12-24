import { Boxes } from "../parts/Boxes";
import { Icon } from "../parts/icons";
import { ExerciseIcon } from "./ExerciseIcon";
import type { Exercise, Lift } from "./workout";

/** The person's exercises. Those done on this day are marked, and open what was recorded. */
export function WorkoutCard({ exercises, done, onPick, onEdit }: { exercises: Exercise[]; done: Lift[]; onPick: (exercise: Exercise, lift?: Lift) => void; onEdit: () => void }) {
  const byId = (id: string) => exercises.find((exercise) => exercise.id === id)!;
  const offered = exercises.filter((exercise) => exercise.on);
  return (
    <section className="card c-workout" aria-labelledby="workout">
      <h2 id="workout">
        <Icon name="straining" />
        Workout
      </h2>
      <button className="icon corner" aria-label="Edit workout" onClick={onEdit}>
        <Icon name="edit" />
      </button>
      {offered.length > 0 ? (
        <Boxes
          label="Exercises"
          words={offered.map((exercise) => exercise.id)}
          chosen={done.map((lift) => lift.item_id)}
          name={(id) => byId(id).name}
          icon={(id) => <ExerciseIcon name={byId(id).name} />}
          onPick={(id) =>
            onPick(
              byId(id),
              done.find((lift) => lift.item_id === id),
            )
          }
        />
      ) : (
        <button className="empty" onClick={onEdit}>
          Add your exercises
        </button>
      )}
    </section>
  );
}
