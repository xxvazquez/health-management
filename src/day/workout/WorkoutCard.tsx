import { AREAS } from "../areas";
import { Boxes } from "../parts/Boxes";
import { Word } from "../parts/Button";
import { Card } from "../parts/Card";
import { ExerciseIcon } from "./ExerciseIcon";
import type { Exercise, Lift } from "./workout";

/** The person's exercises. Those done on this day are marked, and open what was recorded. */
export function WorkoutCard({ exercises, done, onPick, onEdit, onTrends }: { exercises: Exercise[]; done: Lift[]; onPick: (exercise: Exercise, lift?: Lift) => void; onEdit: () => void; onTrends: () => void }) {
  const byId = (id: string) => exercises.find((exercise) => exercise.id === id)!;
  const offered = exercises.filter((exercise) => exercise.on);
  return (
    <Card title={AREAS.workout.name} icon={AREAS.workout.icon} tone="workout" onEdit={onEdit} onTrends={onTrends}>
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
        <Word onClick={onEdit}>Add your exercises</Word>
      )}
    </Card>
  );
}
