import { useState } from "react";
import { useData } from "@/data/DataProvider";
import { useFolding } from "../parts/Card";
import type { Chosen, OnDay } from "../parts/onDay";
import { unsavedIn } from "../parts/unsaved";
import { useWorkout } from "./useWorkout";
import type { Exercise } from "./workout";
import { WorkoutCard } from "./WorkoutCard";
import { WorkoutEdit } from "./WorkoutEdit";
import { WorkoutSheet } from "./WorkoutSheet";

type Open = "edit" | { exercise: Exercise; id?: string };

/** Workout on Day. */
export function useWorkoutDay({ day, today, record, onTrends }: Chosen): OnDay {
  const { exercises, byDay } = useWorkout();
  const { owner } = useData();
  // An exercise that was being written when the phone closed the app opens again.
  const [open, setOpen] = useState<Open | null>(() => (unsavedIn(owner, "workout", (id) => exercises.some((exercise) => exercise.id === id)) ? "edit" : null));
  const folding = useFolding("workout");
  const close = () => setOpen(null);
  return {
    card: <WorkoutCard day={day} today={today} exercises={exercises} done={byDay.get(day) ?? []} onPick={(exercise, saved) => (saved ? setOpen({ exercise, id: saved.id }) : record(() => setOpen({ exercise })))} onEdit={() => setOpen("edit")} onTrends={onTrends} folding={folding} />,
    sheets: open === "edit" ? <WorkoutEdit today={today} onClose={close} /> : open && <WorkoutSheet key={`${open.exercise.id} ${day}`} exercise={open.exercise} day={day} today={today} id={open.id} onClose={close} />,
  };
}
