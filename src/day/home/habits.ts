import type { Change } from "@/data/store";
import type { Row } from "@/data/tables";
import { sameWord, sortedBy } from "../parts/words";
import { addDone, addTask, endOf, type Done, type HomeTask, type Us } from "./home";

/** A habit from before there were routines, with one record of each day it was marked. */
export interface Habit {
  id: string;
  name: string;
  archived: boolean;
  days: { id: string; date: string; at: unknown }[];
}

/** One marked holds nothing or 1. Anything above is an amount, such as the minutes slept, and is no routine. */
const isAmount = (row: Row) => Number(row.value ?? 0) > 1;
const isMarked = (row: Row) => row.value === null || row.value === undefined || Number(row.value) > 0;

export function habitsFrom(items: Row[], logs: Row[]): Habit[] {
  const habits = items.map((item) => {
    const own = logs.filter((log) => log.item_id === item.id);
    // The one with the lowest id stands for a day, so that two devices choose the same.
    const days = new Map<string, Row>();
    for (const log of [...own].filter(isMarked).sort((a, b) => (String(a.id) < String(b.id) ? -1 : 1))) if (!days.has(String(log.date))) days.set(String(log.date), log);
    return { amounts: own.some(isAmount), id: String(item.id), name: String(item.name), archived: item.is_archived === true, days: [...days].map(([date, log]) => ({ id: String(log.id), date, at: log.updated_at })) };
  });
  return sortedBy(habits.filter(({ amounts }) => !amounts), ({ name }) => name).map(({ id, name, archived, days }) => ({ id, name, archived, days }));
}

const routineOf = (habit: Habit, tasks: HomeTask[]) => tasks.find((task) => task.id === habit.id) ?? tasks.find((task) => !task.paperOnly && sameWord(task.name, habit.name));

/** What becoming a routine adds. The habit itself stays as it is. A routine of the same name takes its days in, without those
 * it has already. Everything keeps the id it had as a habit, so doing this on two devices adds it once. */
export function asRoutine(habit: Habit, tasks: HomeTask[], done: Done[], us: Us): Change[] {
  const there = routineOf(habit, tasks);
  const id = there?.id ?? habit.id;
  const known = done.filter((one) => one.taskId === id);
  const days = habit.days.filter(({ date }) => !known.some((one) => one.date <= date && endOf(one) >= date));
  return [
    ...(there ? [] : [addTask(tasks, { name: habit.name, category: "", repeat: "daily", perPeriod: 1 }, "routines", habit)]),
    ...days.map((day) => addDone(id, "me", day.date, "day", 1, us, day)),
  ];
}

/** Those that aren't a routine yet. One that was brought over stays so, also after a day of it was taken away. */
export const habitsLeft = (habits: Habit[], tasks: HomeTask[], done: Done[], us: Us) => {
  const ids = new Set(done.map((one) => one.id));
  return habits.filter((habit) => !tasks.some((task) => task.id === habit.id) && !habit.days.some((day) => ids.has(day.id)) && asRoutine(habit, tasks, done, us).length > 0);
};
