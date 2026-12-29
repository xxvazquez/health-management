import { useMemo } from "react";
import { useData } from "@/data/DataProvider";
import { Act } from "../parts/Button";
import { NotSaved } from "../parts/NotSaved";
import { Picture } from "../parts/pictures";
import { Row, Tile } from "../parts/Row";
import { Section } from "../parts/Section";
import { useChanges } from "../parts/useSaving";
import { doneFrom, tasksFrom } from "./home";
import { asRoutine, habitsFrom, habitsLeft, type Habit } from "./habits";
import { useHome } from "./useHome";

/** The habits from before that aren't routines yet. Adding one brings all its days along. */
export function OldHabits() {
  const { rows, read } = useData();
  const { failed, change } = useChanges();
  const { us, tasks, done } = useHome();
  const [items, logs] = [rows("habit_items"), rows("habit_logs")];
  const left = useMemo(() => habitsLeft(habitsFrom(items, logs), tasks, done, us), [items, logs, tasks, done, us]);
  const add = (habit: Habit) =>
    void change(async () => {
      const [stored, entries] = [tasksFrom(await read("home_tasks"), "routines"), doneFrom(await read("home_task_entries"), us)];
      return habitsLeft([habit], stored, entries, us).flatMap((one) => asRoutine(one, stored, entries, us));
    });
  if (!left.length) return null;
  return (
    <Section heading="Your earlier habits">
      {failed && <NotSaved />}
      {left.map((habit) => {
        const days = `${habit.days.length} ${habit.days.length === 1 ? "day" : "days"}`;
        return <Row key={habit.id} picture={<Tile icon={<Picture icon={null} name={habit.name} size={20} />} />} name={habit.name} note={habit.archived ? `${days}, archived` : days} end={<Act icon="plus" says={`Add ${habit.name}`} onClick={() => add(habit)} />} />;
      })}
    </Section>
  );
}
