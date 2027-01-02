import { useEffect, useMemo, useState, type ComponentProps, type ReactNode } from "react";
import { useData } from "@/data/DataProvider";
import { useFolding } from "../parts/Card";
import { DayBox, linedUp } from "../parts/DayBox";
import type { Calendar, Things } from "../Calendar";
import type { Month } from "../parts/Month";
import type { Chosen, OnDay } from "../parts/onDay";
import { Picture } from "../parts/pictures";
import { unsavedIn } from "../parts/unsaved";
import { timesOn, type ListName, type OwnList } from "./home";
import { HomeCard } from "./HomeCard";
import { HomeEdit } from "./HomeEdit";
import type { Filled } from "./HomePaper";
import { HomePrint } from "./HomePrint";
import { keepPrinter } from "./printer";
import { useHome, WhichList } from "./useHome";

/** Opening the app comes first. */
const PRINTER_MS = 2000;

type Paper = Pick<ComponentProps<typeof Month>, "month" | "recorded" | "onPick">;

/** The card of one list and the windows it opens. */
function useCard(list: ListName, { day, today, record, week, tools, line, onTrends }: Pick<Chosen, "day" | "today" | "record"> & Partial<Pick<Chosen, "tools" | "line">> & { week?: ReactNode; onTrends?: () => void }): Pick<OnDay, "card" | "sheets"> & { paper: Paper | null } {
  const { owner } = useData();
  const { tasks, pages, done, paper } = useHome(list);
  /** The month on paper: that of the chosen day, until another is picked. */
  const [picked, setPicked] = useState<{ day: string; month: string } | null>(null);
  const month = picked?.day === day ? picked.month : day.slice(0, 7);
  const onMonth = (month: string) => setPicked({ day, month });
  // A task or a group that was being written when the phone closed the app opens again.
  const [open, setOpen] = useState<"edit" | "print" | null>(() => (unsavedIn(owner, list, (id) => tasks.some((task) => task.id === id)) || unsavedIn(owner, `${list} groups`, (id) => tasks.some((task) => task.category === id && !task.archived)) ? "edit" : null));
  /** Kept here, so that a second tap still takes back what was filled in from paper after a look at another place. */
  const [filled] = useState<Filled>(() => new Map());
  const folding = useFolding(list);
  const pictures = [...tasks, ...pages].flatMap(({ icon }) => icon ?? []).join(" ");
  useEffect(() => {
    if (!paper) return;
    const timer = window.setTimeout(() => void keepPrinter(pictures.split(" ").filter(Boolean)).catch(() => undefined), PRINTER_MS);
    return () => window.clearTimeout(timer);
  }, [paper, pictures]);
  const close = () => setOpen(null);
  const about = (what: ReactNode) => <WhichList value={list}>{what}</WhichList>;
  return {
    card: about(<HomeCard week={week} tools={tools} line={line} day={day} record={record} onEdit={() => setOpen("edit")} onPrint={() => setOpen("print")} onTrends={onTrends} folding={folding} today={today} month={month} onMonth={list !== "home" ? onMonth : undefined} filled={filled} />),
    paper: paper ? { month, recorded: done.map((one) => one.date), onPick: onMonth } : null,
    sheets: about(open === "edit" ? <HomeEdit onClose={close} /> : open === "print" && <HomePrint today={today} onClose={close} />),
  };
}

/** What one person does or takes, on Diary. With a `week` the dates stand at its top, unless a whole month is on paper there. */
export function useOwnDay(list: OwnList, { week, onDay, ...chosen }: Pick<Chosen, "day" | "today" | "record" | "tools" | "line"> & Partial<Pick<Chosen, "week" | "onDay">> & { onTrends?: () => void }): OnDay & { things: Things; paper: Paper | null } {
  const { tasks, groups, done, paper } = useHome(list);
  // What was filled in from paper for a week or a month doesn't say on which day.
  const things = useMemo((): Things => {
    const days = new Map<string, Set<string>>();
    for (const { taskId, covers, amount, date } of done) if (covers === "day" && amount > 0) days.set(date, (days.get(date) ?? new Set()).add(taskId));
    const known = new Set([...days.values()].flatMap((ids) => [...ids]));
    const kinds = groups(tasks).flatMap((group) => group.tasks).filter((task) => known.has(task.id));
    return {
      tone: list,
      kinds: kinds.map(({ id, name, icon }) => ({ id, name, icon: (size) => <Picture icon={icon ?? null} name={name} size={size} /> })),
      byDay: new Map([...days].map(([date, ids]) => [date, kinds.filter((task) => ids.has(task.id)).map(({ id, name }) => ({ id, says: name }))])),
    };
  }, [list, tasks, groups, done]);
  /** Each has the same line on every day of the week shown, and a tap on a box goes to its day. */
  const strip =
    !paper &&
    week?.((date, shown) => {
      const on = (day: string, id: string) => things.byDay.get(day)?.some((one) => one.id === id);
      return linedUp(things.kinds.filter(({ id }) => shown.some((day) => on(day, id))), ({ id, name, icon }) => {
        if (!on(date, id)) return null;
        const times = timesOn(done, id, date);
        return <DayBox icon={icon?.(18)} text={times > 1 && `${times}×`} says={[name, times > 1 && `${times} times`].filter(Boolean).join(", ")} onOpen={() => onDay?.(date)} />;
      });
    });
  return { things, ...useCard(list, { ...chosen, week: strip }) };
}

/** The home tasks on Home. The month on paper is chosen at the top of the page. */
export function useHomeDay({ onTrends, ...chosen }: Pick<Chosen, "day" | "today" | "record" | "onTrends">): OnDay & { month: ComponentProps<typeof Calendar>["home"]; paper: Paper | null } {
  const { counts, names, looks, us, done } = useHome("home");
  return {
    month: { counts, names, looks },
    ...useCard("home", { ...chosen, onTrends: us.partner && done.length > 0 ? onTrends : undefined }),
  };
}
