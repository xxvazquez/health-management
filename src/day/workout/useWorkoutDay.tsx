import { useState } from "react";
import { useData } from "@/data/DataProvider";
import type { Things } from "../Calendar";
import { useFolding } from "../parts/Card";
import type { Chosen, OnDay } from "../parts/onDay";
import { unsavedIn } from "../parts/unsaved";
import { ExerciseIcon } from "./ExerciseIcon";
import { useWorkout } from "./useWorkout";
import { amount, shadesOf, type Exercise, type Lift } from "./workout";
import { WorkoutCard } from "./WorkoutCard";
import { WorkoutEdit } from "./WorkoutEdit";
import { WorkoutSheet } from "./WorkoutSheet";

type Open = "edit" | { exercise: Exercise; day: string; id?: string };

/** Workout on Day. */
export function useWorkoutDay({ day, today, record, week, tools, line, log, onTrends }: Chosen): OnDay & { things: Things } {
  const { exercises, lifts, byDay } = useWorkout();
  const shade = shadesOf(lifts);
  const { owner } = useData();
  // An exercise that was being written when the phone closed the app opens again.
  const [open, setOpen] = useState<Open | null>(() => (unsavedIn(owner, "workout", (id) => exercises.some((exercise) => exercise.id === id)) ? "edit" : null));
  const folding = useFolding("workout");
  const close = () => setOpen(null);
  const onOpen = (exercise: Exercise, { id, date }: Lift) => setOpen({ exercise, day: date, id });
  const lifted = new Set([...byDay.values()].flat().map((one) => one.item_id));
  const things: Things = {
    tone: "workout",
    kinds: exercises.filter(({ id }) => lifted.has(id)).map(({ id, name }) => ({ id, name, icon: (size) => <ExerciseIcon name={name} size={size} /> })),
    byDay: new Map([...byDay].map(([date, lifts]) => [date, exercises.flatMap((exercise) => lifts.filter((one) => one.item_id === exercise.id).slice(-1).map((one) => ({ id: exercise.id, text: one.weight_kg, shade: shade(one), says: `${exercise.name} ${amount(one, exercise)}` })))])),
  };
  return {
    things,
    card: <WorkoutCard day={day} today={today} exercises={exercises} done={byDay.get(day) ?? []} week={week} tools={tools} line={line} log={log} onOpen={onOpen} onPick={(exercise, saved) => (saved ? onOpen(exercise, saved) : record(() => setOpen({ exercise, day })))} onEdit={() => setOpen("edit")} onTrends={onTrends} folding={folding} />,
    sheets: open === "edit" ? <WorkoutEdit today={today} onClose={close} /> : open && <WorkoutSheet key={`${open.exercise.id} ${open.day}`} exercise={open.exercise} day={open.day} today={today} id={open.id} onClose={close} />,
  };
}
