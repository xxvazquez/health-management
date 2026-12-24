import { useMemo } from "react";
import { useData } from "@/data/DataProvider";
import { exercisesFrom, lastByDay, liftsFrom } from "./workout";

/** The person's exercises and everything recorded for them. */
export function useWorkout() {
  const { rows } = useData();
  const [items, logs, preferences] = [rows("workout_items"), rows("workout_logs"), rows("user_preferences")[0]];
  return useMemo(() => {
    const exercises = exercisesFrom(items, preferences);
    const lifts = liftsFrom(logs, exercises);
    return { exercises, lifts, byDay: lastByDay(lifts, exercises) };
  }, [items, logs, preferences]);
}
