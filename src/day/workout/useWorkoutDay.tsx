import { useState } from "react";
import { useData } from "@/data/DataProvider";
import { useFolding } from "../parts/Card";
import type { Chosen, OnDay } from "../parts/onDay";
import { unsavedIn } from "../parts/unsaved";
import { useWorkout } from "./useWorkout";
import type { Exercise, Lift } from "./workout";
import { WorkoutCard } from "./WorkoutCard";
import { WorkoutEdit } from "./WorkoutEdit";
import { WorkoutSheet } from "./WorkoutSheet";

type Open = "edit" | { exercise: Exercise; day: string; id?: string };

/** Workout on Day. */
export function useWorkoutDay({ day, today, record, week, onTrends }: Chosen): OnDay {
  const { exercises, byDay } = useWorkout();
  const { owner } = useData();
  // An exercise that was being written when the phone closed the app opens again.
  const [open, setOpen] = useState<Open | null>(() => (unsavedIn(owner, "workout", (id) => exercises.some((exercise) => exercise.id === id)) ? "edit" : null));
  const folding = useFolding("workout");
  const close = () => setOpen(null);
  const onOpen = (exercise: Exercise, { id, date }: Lift) => setOpen({ exercise, day: date, id });
  return {
    card: <WorkoutCard day={day} today={today} exercises={exercises} done={byDay.get(day) ?? []} week={(boxes) => week("workout", boxes)} onOpen={onOpen} onPick={(exercise, saved) => (saved ? onOpen(exercise, saved) : record(() => setOpen({ exercise, day })))} onEdit={() => setOpen("edit")} onTrends={onTrends} folding={folding} />,
    sheets: open === "edit" ? <WorkoutEdit today={today} onClose={close} /> : open && <WorkoutSheet key={`${open.exercise.id} ${open.day}`} exercise={open.exercise} day={open.day} today={today} id={open.id} onClose={close} />,
  };
}
