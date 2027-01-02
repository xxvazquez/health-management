import { createContext, useContext, useMemo } from "react";
import { useData } from "@/data/DataProvider";
import { countsByDay, doneFrom, homePage, homeSettings, inGroups, isDated, looksOf, routinePage, ownSettings, partnerName, partsOf, setHome, setHomePage, setOwn, setRoutinePage, tasksFrom, usFrom, type HomeTask, type ListName, type ListSettings, type Who } from "./home";
import { sheetPages, type PageChoice, type SheetPage } from "./sheets";

/** What each list is called on its card and in its windows. */
export const LISTS = {
  home: { title: "Our home", one: "home task", many: "home tasks", short: "task", file: "Home sheets" },
  routines: { title: "Routines", one: "routine", many: "routines", short: "routine", file: "Routine sheets" },
  supplements: { title: "Supplements", one: "supplement", many: "supplements", short: "supplement", file: "Supplement sheets" },
} as const satisfies Record<ListName, object>;

/** The list that a card and its windows are about. */
export const WhichList = createContext<ListName>("home");

/** The initial of the person whose phone this is. */
export const MyInitial = createContext("");

/** One list of tasks, and what was done. Only the home has a partner, so elsewhere nothing asks who did it. */
export function useHome(given?: ListName) {
  const { rows, read, owner } = useData();
  const here = useContext(WhichList);
  const mine = useContext(MyInitial);
  const list = given ?? here;
  const [items, entries, preferences, links, homes, shared] = [rows("home_tasks"), rows("home_task_entries"), rows("user_preferences")[0], rows("partner_links"), rows("home_settings"), rows("home_sheet_pages")];
  return useMemo(() => {
    const home = list === "home";
    const us = home ? usFrom(links, owner) : { me: owner };
    const settings = list === "home" ? homeSettings(homes) : ownSettings(preferences, list, homes);
    const tasks = tasksFrom(items, list).map((task) => (task.supplement ? { ...task, appOnly: settings.appOnly?.[task.id] === true } : task));
    const known = new Set(tasks.map((task) => task.id));
    const done = doneFrom(entries, us).filter((one) => known.has(one.taskId));
    const names: Record<Who, string> = { me: "You", partner: partnerName(preferences), both: "Both" };
    const theirs = names.partner.charAt(0).toUpperCase();
    const initials: Record<Who, string> = { me: mine, partner: theirs, both: `${mine} | ${theirs}` };
    /** Changes some settings of this list, from what is stored at that moment. */
    const set = async (changed: (now: ListSettings) => Partial<ListSettings>) => {
      const stored = await read("home_settings");
      if (list === "home") return setHome(stored, us, changed(homeSettings(stored)));
      const [now] = await read("user_preferences");
      return setOwn(now, list, changed(ownSettings(now, list, stored)));
    };
    const parts = (some: HomeTask[]) => partsOf(some, list, preferences);
    const pages = sheetPages(parts(tasks.filter((task) => !task.appOnly)).flatMap((part) => part.tasks), (page) => (home ? homePage(shared, page) : routinePage(preferences, page)));
    /** Changes what a printed page has of its own, from what is stored at that moment. */
    const setPage = async (page: SheetPage, chosen: Partial<PageChoice>) => (home ? setHomePage(await read("home_sheet_pages"), us, page, chosen) : setRoutinePage((await read("user_preferences"))[0], page, chosen));
    return { list, pages, setPage, words: LISTS[list], us, tasks, groups: (some: HomeTask[]) => inGroups(some, list, preferences), parts, done, names, initials, looks: looksOf(home ? homes : [], us), paper: settings.tracking === "paper", dated: isDated(preferences, list), settings, set, counts: countsByDay(done, tasks), used: new Set(entries.map((entry) => String(entry.task_id))) };
  }, [items, entries, preferences, links, homes, shared, owner, list, read, mine]);
}
