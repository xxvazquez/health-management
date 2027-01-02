"use client";

import { useState } from "react";
import { useData } from "@/data/DataProvider";
import { ConfirmUnused } from "../parts/ConfirmUnused";
import { EditList } from "../parts/EditList";
import { Icon } from "../parts/icons";
import { Quiet } from "../parts/Message";
import { NotSaved } from "../parts/NotSaved";
import { Sheet, Tools } from "../parts/Sheet";
import { useChanges, useCloseWhenGone } from "../parts/useSaving";
import { useSort } from "../parts/useSort";
import { useForm } from "../parts/unsaved";
import { ExerciseIcon } from "./ExerciseIcon";
import { ExerciseSheet, type ExerciseWords } from "./ExerciseSheet";
import { useWorkout } from "./useWorkout";
import { addExercise, changeExercise, heldIn, heldInUnit, nameTaken, saveExerciseOrder, unitsOf, type Exercise } from "./workout";

/** The person's exercises: which are on the card, in what order, those archived, and new ones. A tap on one opens it. */
export function WorkoutEdit({ today, onClose }: { today: string; onClose: () => void }) {
  const { rows, read } = useData();
  const { failed, change } = useChanges();
  const { exercises, lifts } = useWorkout();
  const { left, opened, setOpened, adding, field, toggle, leave } = useForm<ExerciseWords, Exercise>("workout", (id) => exercises.find((exercise) => exercise.id === id));
  useCloseWhenGone(opened !== null && !exercises.some(({ id }) => id === opened.id), leave);
  const [deleting, setDeleting] = useState<Exercise | null>(null);

  const unused = (exercise: Exercise) => !lifts.some((lift) => lift.item_id === exercise.id);
  const order = (ids: string[]) => change(async () => [saveExerciseOrder((await read("user_preferences"))[0], ids)]);
  const sort = useSort(exercises.map(({ id, name }) => ({ key: id, name })), (ids) => void order(ids), 20);
  const add = (name: string, unit: string, extras: string[]) => change(async () => addExercise(await read("workout_items"), await read("categories"), name, unit, extras, today));
  return (
    <>
      <Sheet
        title="Edit workout"
        icon={null}
        tone="workout"
        onClose={onClose}
        also={sort.back}
        left={
          <Tools>
            <button aria-label="Add an exercise" aria-expanded={adding} onClick={toggle}>
              <Icon name="plus" />
            </button>
            {sort.button}
          </Tools>
        }
      >
        {failed && <NotSaved />}
        {exercises.length === 0 && <Quiet>No exercises yet. Add one with +.</Quiet>}
        {exercises.length > 0 && (
          <EditList
            label="Exercises"
            items={exercises.map((exercise) => ({
              key: exercise.id,
              name: exercise.name,
              on: exercise.on,
              icon: <ExerciseIcon name={exercise.name} size={20} />,
              onOpen: () => setOpened(exercise),
              // One in use has its bin inside.
              onDelete: !exercise.on && unused(exercise) ? () => setDeleting(exercise) : undefined,
            }))}
            onArchive={(id, archived) => void change(async () => [{ table: "workout_items", edit: { id, is_archived: archived } }])}
            onOrder={order}
          />
        )}
      </Sheet>
      {adding && (
        <ExerciseSheet
          unsaved={left}
          field={field}
          units={unitsOf(exercises)}
          taken={(name, unit) => heldIn(rows("workout_items"), name) ?? heldInUnit(exercises, lifts, name, unit)}
          onSave={async (name, unit, extras) => {
            const saved = await add(name, unit, extras);
            if (saved) leave();
            return saved;
          }}
          onClose={leave}
        />
      )}
      {opened && (
        <ExerciseSheet
          exercise={opened}
          unsaved={left}
          units={unitsOf(exercises)}
          taken={(name) => nameTaken(rows("workout_items"), opened.id, name)}
          onDelete={unused(opened) ? () => (leave(), setDeleting(opened)) : undefined}
          onSave={async (name, unit, extras) => {
            const saved = await change(async () => changeExercise(opened, name, unit, extras));
            if (saved) leave();
            return saved;
          }}
          onClose={leave}
        />
      )}
      <ConfirmUnused thing={deleting} onDelete={(id) => void change(async () => [{ table: "workout_items", remove: { id } }])} onDone={() => setDeleting(null)} />
    </>
  );
}
