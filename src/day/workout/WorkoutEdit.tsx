"use client";

import { useState } from "react";
import { useData } from "@/data/DataProvider";
import { useAdding } from "../parts/AddWord";
import { EditList } from "../parts/EditList";
import { Icon } from "../parts/icons";
import { Quiet } from "../parts/Message";
import { NotSaved } from "../parts/NotSaved";
import { Confirm, Sheet, Tools, useBackCloses } from "../parts/Sheet";
import { useChanges } from "../parts/useSaving";
import { useSort } from "../parts/useSort";
import { ExerciseIcon } from "./ExerciseIcon";
import { ExerciseWindow } from "./ExerciseWindow";
import { useWorkout } from "./useWorkout";
import { addExercise, changeExercise, heldIn, heldInUnit, nameTaken, saveExerciseOrder, unitsOf, type Exercise } from "./workout";

/** The person's exercises: which are on the card, in what order, those archived, and new ones. A tap on one opens it. */
export function WorkoutEdit({ today, onClose }: { today: string; onClose: () => void }) {
  const { rows, read } = useData();
  const { failed, change } = useChanges();
  const { exercises, lifts } = useWorkout();
  const { adding, field, toggle, close } = useAdding();
  const [opened, setOpened] = useState<Exercise | null>(null);
  const [deleting, setDeleting] = useState<Exercise | null>(null);
  useBackCloses(true, () => {
    const inside = adding || opened !== null || deleting !== null;
    if (!inside) onClose();
    close();
    setOpened(null);
    setDeleting(null);
    return !inside;
  });

  const unused = (exercise: Exercise) => !lifts.some((lift) => lift.item_id === exercise.id);
  const order = (ids: string[]) => change(async () => [saveExerciseOrder((await read("user_preferences"))[0], ids)]);
  const sort = useSort(exercises.map(({ id, name }) => ({ key: id, name })), (ids) => void order(ids));
  const add = (name: string, unit: string) => change(async () => addExercise(await read("workout_items"), await read("categories"), name, unit, today));
  return (
    <>
      <Sheet
        title="Edit workout"
        icon={null}
        tone="workout"
        onClose={onClose}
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
        {sort.undo}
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
        <ExerciseWindow
          field={field}
          units={unitsOf(exercises)}
          taken={(name, unit) => heldIn(rows("workout_items"), name) ?? heldInUnit(exercises, lifts, name, unit)}
          onSave={(name, unit) => {
            void add(name, unit);
            close();
          }}
          onCancel={close}
        />
      )}
      {opened && (
        <ExerciseWindow
          exercise={opened}
          units={unitsOf(exercises)}
          taken={(name) => nameTaken(rows("workout_items"), opened.id, name)}
          onDelete={unused(opened) ? () => (setOpened(null), setDeleting(opened)) : undefined}
          onSave={(name, unit) => {
            void change(async () => [changeExercise(opened.id, name, unit)]);
            setOpened(null);
          }}
          onCancel={() => setOpened(null)}
        />
      )}
      {deleting && (
        <Confirm
          question={`Delete “${deleting.name}”?`}
          note="Nothing is recorded for it."
          action="Delete"
          onYes={() => {
            void change(async () => [{ table: "workout_items", remove: { id: deleting.id } }]);
            setDeleting(null);
          }}
          onNo={() => setDeleting(null)}
        />
      )}
    </>
  );
}
