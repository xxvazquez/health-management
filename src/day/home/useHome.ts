import { useMemo } from "react";
import { useData } from "@/data/DataProvider";
import { countsByDay, doneFrom, isDated, onPaper, partnerName, sheetSettings, tasksFrom, type Who } from "./home";

/** The home tasks two people share, and what was done. */
export function useHome() {
  const { rows, owner } = useData();
  const [items, entries, preferences] = [rows("home_tasks"), rows("home_task_entries"), rows("user_preferences")[0]];
  return useMemo(() => {
    const tasks = tasksFrom(items);
    const done = doneFrom(entries, owner);
    const names: Record<Who, string> = { me: "You", partner: partnerName(preferences), both: "Both" };
    return { tasks, done, names, paper: onPaper(preferences), dated: isDated(preferences), settings: sheetSettings(preferences), counts: countsByDay(done, tasks), used: new Set(entries.map((entry) => String(entry.task_id))) };
  }, [items, entries, preferences, owner]);
}
