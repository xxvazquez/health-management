"use client";

import { useRef, useState } from "react";
import { useData } from "@/data/DataProvider";
import type { Change } from "@/data/store";
import { AddWord, useAdding } from "../parts/AddWord";
import { Boxes } from "../parts/Boxes";
import { EditList } from "../parts/EditList";
import { Icon } from "../parts/icons";
import { NotSaved } from "../parts/NotSaved";
import { Confirm, Sheet, useBackCloses } from "../parts/Sheet";
import { ExerciseIcon } from "./ExerciseIcon";
import { useWorkout } from "./useWorkout";
import { addExercise, ANOTHER, heldIn, isSorted, LONGEST_UNIT, saveExerciseOrder, sorted, unitFrom, unitOf, UNITS, unitsOf, unitTaken, type Exercise } from "./workout";

/** The person's exercises: which are on the card, in what order, and new ones. */
export function WorkoutEdit({ today, onClose }: { today: string; onClose: () => void }) {
  const { rows, read, save } = useData();
  const { exercises, lifts } = useWorkout();
  const { adding, field, toggle } = useAdding();
  const ownUnit = useAdding();
  const [unit, setUnit] = useState(UNITS[0]);
  const units = [...new Set([...unitsOf(exercises), unit])];
  const [deleting, setDeleting] = useState<Exercise | null>(null);
  const [failed, setFailed] = useState(false);
  const queue = useRef<Promise<void>>(Promise.resolve());
  useBackCloses(true, () => (onClose(), true));

  // One after the other, each from what the one before left.
  const change = (make: () => Promise<Change[]>) => {
    queue.current = queue.current.then(async () => {
      try {
        await save(await make());
        setFailed(false);
      } catch {
        setFailed(true);
      }
    });
    return queue.current;
  };
  const order = (ids: string[]) => change(async () => [saveExerciseOrder((await read("user_preferences"))[0], ids)]);
  const add = (name: string) => change(async () => addExercise(await read("workout_items"), await read("categories"), name, unit, today));
  return (
    <>
      <Sheet
        title="Edit workout"
        icon={null}
        tone="workout"
        onClose={onClose}
        left={
          <span className="tools">
            <button aria-label="Add an exercise" aria-expanded={adding} onClick={toggle}>
              <Icon name="plus" />
            </button>
            <button aria-label="Sort A–Z" disabled={isSorted(exercises)} onClick={() => void order(sorted(exercises).map((exercise) => exercise.id))}>
              <Icon name="sort" />
            </button>
          </span>
        }
        right={<button onClick={onClose}>Done</button>}
      >
        {failed && <NotSaved />}
        {adding && (
          <>
            <AddWord what="New exercise" field={field} taken={(name) => heldIn(rows("workout_items"), name)} onAdd={(name) => void add(name)} />
            <Boxes
              heading="Counted in"
              words={[...units, ANOTHER]}
              chosen={[ownUnit.adding ? ANOTHER : unit]}
              name={(word) => (word === ANOTHER ? "Add a unit" : word)}
              inside={(word) => (word === ANOTHER ? <Icon name="plus" /> : unitOf(word).short)}
              onPick={(word) => {
                if (word === ANOTHER) return ownUnit.toggle();
                setUnit(word);
                ownUnit.close();
              }}
            />
            {ownUnit.adding && (
              <AddWord
                what="New unit"
                longest={LONGEST_UNIT}
                field={ownUnit.field}
                taken={unitTaken}
                onAdd={(word) => {
                  setUnit(unitFrom(word, units));
                  ownUnit.close();
                }}
              />
            )}
          </>
        )}
        {exercises.length === 0 && !adding && <p className="example">No exercises yet. Add one with +.</p>}
        {exercises.length > 0 && (
          <section>
            {adding && <h3>Exercises</h3>}
            <EditList
              label="Exercises"
              items={exercises.map((exercise) => ({
                key: exercise.id,
                name: exercise.name,
                on: exercise.on,
                says: `Offer ${exercise.name}`,
                icon: <ExerciseIcon name={exercise.name} size={20} />,
                extra: !lifts.some((lift) => lift.item_id === exercise.id) && (
                  <button className="gone" aria-label={`Delete ${exercise.name}`} onClick={() => setDeleting(exercise)}>
                    <Icon name="bin" />
                  </button>
                ),
              }))}
              onSwitch={(id, on) => void change(async () => [{ table: "workout_items", edit: { id, is_archived: !on } }])}
              onOrder={order}
            />
          </section>
        )}
      </Sheet>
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
