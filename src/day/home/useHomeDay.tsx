import { useState, type ComponentProps, type ReactNode } from "react";
import { useData } from "@/data/DataProvider";
import { useFolding } from "../parts/Card";
import type { Calendar } from "../Calendar";
import type { Chosen, OnDay } from "../parts/onDay";
import { unsavedIn } from "../parts/unsaved";
import type { ListName } from "./home";
import { HomeCard } from "./HomeCard";
import { HomeEdit } from "./HomeEdit";
import type { Filled } from "./HomePaper";
import { HomePrint } from "./HomePrint";
import { useHome, WhichList } from "./useHome";

/** The card of one list and the windows it opens. */
function useCard(list: ListName, { day, today, record, onTrends }: Pick<Chosen, "day" | "today" | "record"> & { onTrends?: () => void }): Pick<OnDay, "card" | "sheets"> {
  const { owner } = useData();
  const { tasks } = useHome(list);
  // A task that was being written when the phone closed the app opens again.
  const [open, setOpen] = useState<"edit" | "print" | null>(() => (unsavedIn(owner, list, (id) => tasks.some((task) => task.id === id)) ? "edit" : null));
  /** Kept here, so that a second tap still takes back what was filled in from paper after a look at another place. */
  const [filled] = useState<Filled>(() => new Map());
  const folding = useFolding(list);
  const close = () => setOpen(null);
  const about = (what: ReactNode) => <WhichList value={list}>{what}</WhichList>;
  return {
    card: about(<HomeCard day={day} record={record} onEdit={() => setOpen("edit")} onPrint={() => setOpen("print")} onTrends={onTrends} folding={folding} today={today} filled={filled} />),
    sheets: about(open === "edit" ? <HomeEdit onClose={close} /> : open === "print" && <HomePrint today={today} onClose={close} />),
  };
}

/** What a person does for themselves, on Diary. */
export const useRoutinesDay = (chosen: Pick<Chosen, "day" | "today" | "record" | "onTrends">): OnDay => useCard("routines", chosen);

/** The home tasks on Home. */
export function useHomeDay({ onTrends, ...chosen }: Pick<Chosen, "day" | "today" | "record" | "onTrends">): OnDay & { month: ComponentProps<typeof Calendar>["home"] } {
  const { counts, names, looks, us, done } = useHome("home");
  return {
    month: { counts, names, looks },
    ...useCard("home", { ...chosen, onTrends: us.partner && done.length > 0 ? onTrends : undefined }),
  };
}
