import { useState, type ComponentProps, type ReactNode } from "react";
import { useFolding } from "../parts/Card";
import { DayBox } from "../parts/DayBox";
import type { Calendar } from "../Calendar";
import type { Chosen, OnDay } from "../parts/onDay";
import { dayAndMonth } from "../time";
import { Animals } from "./Animals";
import type { ListName } from "./home";
import { HomeCard } from "./HomeCard";
import { HomeEdit } from "./HomeEdit";
import type { Marks } from "./HomePaper";
import { HomePrint } from "./HomePrint";
import { useHome, WhichList } from "./useHome";

/** The card of one list and the windows it opens. */
function useCard(list: ListName, { day, today, record, onTrends }: Pick<Chosen, "day" | "today" | "record"> & { onTrends?: () => void }): Pick<OnDay, "card" | "sheets"> {
  const [open, setOpen] = useState<"edit" | "print" | null>(null);
  /** Marked from paper and not saved yet. Kept here, so a look at another place doesn't lose them. */
  const [marks, setMarks] = useState<Marks>({});
  /** The month they were marked in, kept with them so that Save never holds what isn't shown. */
  const [month, setMonth] = useState<string | null>(null);
  const folding = useFolding(list);
  const close = () => setOpen(null);
  const about = (what: ReactNode) => <WhichList value={list}>{what}</WhichList>;
  return {
    card: about(<HomeCard day={day} record={record} onEdit={() => setOpen("edit")} onPrint={() => setOpen("print")} onTrends={onTrends} folding={folding} today={today} marks={marks} onMark={setMarks} month={month ?? today.slice(0, 7)} onMonth={setMonth} />),
    sheets: about(open === "edit" ? <HomeEdit onClose={close} /> : open === "print" && <HomePrint today={today} onClose={close} />),
  };
}

/** What a person does for themselves, on Diary. */
export const useRoutinesDay = (chosen: Pick<Chosen, "day" | "today" | "record" | "onTrends">): OnDay => useCard("routines", chosen);

/** The home tasks on Home. A box in the week leads to its day. */
export function useHomeDay({ onPick, onTrends, ...chosen }: Pick<Chosen, "day" | "today" | "record" | "onTrends"> & { onPick: (date: string) => void }): OnDay & { boxes: (date: string) => ReactNode; month: ComponentProps<typeof Calendar>["home"] } {
  const { counts, names, looks, us, done } = useHome("home");
  return {
    month: { counts, names, looks },
    boxes: (date) =>
      (["me", "partner"] as const).map((who) => {
        const n = counts.get(date)?.[who];
        const other = counts.get(date)?.[who === "me" ? "partner" : "me"] ?? 0;
        return n ? <DayBox key={who} tone={`c-${looks[who]}${n > other ? " more" : n < other ? " less" : " same"}`} icon={<Animals who={looks[who]} size={18} />} text={n} says={`${names[who]}, ${n} done, ${dayAndMonth(date)}`} onOpen={() => onPick(date)} /> : null;
      }),
    ...useCard("home", { ...chosen, onTrends: us.partner && done.length > 0 ? onTrends : undefined }),
  };
}
