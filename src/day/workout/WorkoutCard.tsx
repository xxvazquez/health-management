import { AREAS } from "../areas";
import { Boxes } from "../parts/Boxes";
import { Card, type Folding } from "../parts/Card";
import { AddRow } from "../parts/Row";
import { ExerciseIcon } from "./ExerciseIcon";
import type { Exercise, Lift } from "./workout";

/** The person's exercises. Those done on this day are marked, and open what was recorded. */
export function WorkoutCard({ exercises, done, onPick, onEdit, onTrends, folding }: { exercises: Exercise[]; done: Lift[]; onPick: (exercise: Exercise, lift?: Lift) => void; onEdit: () => void; onTrends: () => void; folding: Folding }) {
  const byId = (id: string) => exercises.find((exercise) => exercise.id === id)!;
  const offered = exercises.filter((exercise) => exercise.on);
  return (
    <Card title={AREAS.workout.name} icon={AREAS.workout.icon} tone="workout" onEdit={onEdit} onTrends={onTrends} {...folding}>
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
        <AddRow name="Add your exercises" onClick={onEdit} />
      )}
    </Card>
  );
}
