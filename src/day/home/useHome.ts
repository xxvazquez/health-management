import { useMemo } from "react";
import { useData } from "@/data/DataProvider";
import { countsByDay, doneFrom, homeSettings, isDated, looksOf, partnerName, tasksFrom, usFrom, type Who } from "./home";

/** The home tasks two people share, and what was done. */
export function useHome() {
  const { rows, owner } = useData();
  const [items, entries, preferences, links, homes] = [rows("home_tasks"), rows("home_task_entries"), rows("user_preferences")[0], rows("partner_links"), rows("home_settings")];
  return useMemo(() => {
    const us = usFrom(links, owner);
    const tasks = tasksFrom(items);
    const done = doneFrom(entries, us);
    const names: Record<Who, string> = { me: "You", partner: partnerName(preferences), both: "Both" };
    const settings = homeSettings(homes);
    return { us, tasks, done, names, looks: looksOf(homes, us), paper: settings.tracking === "paper", dated: isDated(preferences), settings, counts: countsByDay(done, tasks), used: new Set(entries.map((entry) => String(entry.task_id))) };
  }, [items, entries, preferences, links, homes, owner]);
}
