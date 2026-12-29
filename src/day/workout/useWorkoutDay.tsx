import { useState } from "react";
import { useFolding } from "../parts/Card";
import { DayBox } from "../parts/DayBox";
import type { Chosen, OnDay } from "../parts/onDay";
import { ExerciseIcon } from "./ExerciseIcon";
import { useWorkout } from "./useWorkout";
import { amount, unitOf, type Exercise } from "./workout";
import { WorkoutCard } from "./WorkoutCard";
import { WorkoutEdit } from "./WorkoutEdit";
import { WorkoutSheet } from "./WorkoutSheet";

type Open = "edit" | { exercise: Exercise; day: string; id?: string };

/** Workout on Day. */
export function useWorkoutDay({ day, today, record, week, onTrends }: Chosen): OnDay {
  const { exercises, byDay } = useWorkout();
  const [open, setOpen] = useState<Open | null>(null);
  const folding = useFolding("workout");
  const close = () => setOpen(null);
  const boxes = (date: string) =>
    byDay.get(date)?.map((last) => {
      const exercise = exercises.find((other) => other.id === last.item_id)!;
      return <DayBox key={last.item_id} tone="c-workout" icon={<ExerciseIcon name={exercise.name} size={18} />} text={last.weight_kg} unit={unitOf(exercise.unit).short} says={`${exercise.name}, ${amount(last, exercise)}`} onOpen={() => setOpen({ exercise, day: date, id: last.id })} />;
    });
  return {
    card: <WorkoutCard week={exercises.length > 0 && week("workout", boxes)} day={day} today={today} exercises={exercises} done={byDay.get(day) ?? []} onPick={(exercise, saved) => (saved ? setOpen({ exercise, day, id: saved.id }) : record(() => setOpen({ exercise, day })))} onEdit={() => setOpen("edit")} onTrends={onTrends} folding={folding} />,
    sheets: open === "edit" ? <WorkoutEdit today={today} onClose={close} /> : open && <WorkoutSheet key={`${open.exercise.id} ${open.day}`} exercise={open.exercise} day={open.day} today={today} id={open.id} onClose={close} />,
  };
}
