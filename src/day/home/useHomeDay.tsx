import { useEffect, useState, type ComponentProps, type ReactNode } from "react";
import { useData } from "@/data/DataProvider";
import { useFolding } from "../parts/Card";
import type { Calendar } from "../Calendar";
import type { Month } from "../parts/Month";
import type { Chosen, OnDay } from "../parts/onDay";
import { unsavedIn } from "../parts/unsaved";
import type { ListName } from "./home";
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
function useCard(list: ListName, { day, today, record, onTrends }: Pick<Chosen, "day" | "today" | "record"> & { onTrends?: () => void }): Pick<OnDay, "card" | "sheets"> & { paper: Paper | null } {
  const { owner } = useData();
  const { tasks, done, paper } = useHome(list);
  /** The month on paper: that of the chosen day, until another is picked. */
  const [picked, setPicked] = useState<{ day: string; month: string } | null>(null);
  const month = picked?.day === day ? picked.month : day.slice(0, 7);
  const onMonth = (month: string) => setPicked({ day, month });
  // A task that was being written when the phone closed the app opens again.
  const [open, setOpen] = useState<"edit" | "print" | null>(() => (unsavedIn(owner, list, (id) => tasks.some((task) => task.id === id)) ? "edit" : null));
  /** Kept here, so that a second tap still takes back what was filled in from paper after a look at another place. */
  const [filled] = useState<Filled>(() => new Map());
  const folding = useFolding(list);
  const pictures = tasks.flatMap(({ icon }) => icon ?? []).join(" ");
  useEffect(() => {
    if (!paper) return;
    const timer = window.setTimeout(() => void keepPrinter(pictures.split(" ").filter(Boolean)).catch(() => undefined), PRINTER_MS);
    return () => window.clearTimeout(timer);
  }, [paper, pictures]);
  const close = () => setOpen(null);
  const about = (what: ReactNode) => <WhichList value={list}>{what}</WhichList>;
  return {
    card: about(<HomeCard day={day} record={record} onEdit={() => setOpen("edit")} onPrint={() => setOpen("print")} onTrends={onTrends} folding={folding} today={today} month={month} onMonth={list === "routines" ? onMonth : undefined} filled={filled} />),
    paper: paper ? { month, recorded: done.map((one) => one.date), onPick: onMonth } : null,
    sheets: about(open === "edit" ? <HomeEdit onClose={close} /> : open === "print" && <HomePrint today={today} onClose={close} />),
  };
}

/** What a person does for themselves, on Diary. */
export const useRoutinesDay = (chosen: Pick<Chosen, "day" | "today" | "record" | "onTrends">): OnDay => useCard("routines", chosen);

/** The home tasks on Home. The month on paper is chosen at the top of the page. */
export function useHomeDay({ onTrends, ...chosen }: Pick<Chosen, "day" | "today" | "record" | "onTrends">): OnDay & { month: ComponentProps<typeof Calendar>["home"]; paper: Paper | null } {
  const { counts, names, looks, us, done } = useHome("home");
  return {
    month: { counts, names, looks },
    ...useCard("home", { ...chosen, onTrends: us.partner && done.length > 0 ? onTrends : undefined }),
  };
}
