import { useState, type ComponentProps } from "react";
import { DayBox } from "../parts/DayBox";
import type { Calendar } from "../Calendar";
import type { Chosen, OnDay } from "../parts/onDay";
import { dayAndMonth } from "../time";
import { Animals } from "./Animals";
import { HomeCard } from "./HomeCard";
import { HomeEdit } from "./HomeEdit";
import type { Marks } from "./HomePaper";
import { HomePrint } from "./HomePrint";
import { useHome } from "./useHome";

/** The home tasks on Shared. A box in the week leads to its day. */
export function useHomeDay({ day, today, onPick, onTrends }: Pick<Chosen, "day" | "today" | "onTrends"> & { onPick: (date: string) => void }): OnDay & { month: ComponentProps<typeof Calendar>["home"] } {
  const { counts, names, looks, us, done } = useHome();
  const [open, setOpen] = useState<"edit" | "print" | null>(null);
  /** Marked from paper and not saved yet. Kept here, so a look at Day doesn't lose them. */
  const [marks, setMarks] = useState<Marks>({});
  const close = () => setOpen(null);
  return {
    month: { counts, names, looks },
    boxes: (date) =>
      (["me", "partner"] as const).map((who) => {
        const n = counts.get(date)?.[who];
        const other = counts.get(date)?.[who === "me" ? "partner" : "me"] ?? 0;
        return n ? <DayBox key={who} tone={`c-${looks[who]}${n > other ? " more" : n < other ? " less" : " same"}`} icon={<Animals who={looks[who]} size={18} />} text={n} says={`${names[who]}, ${n} done, ${dayAndMonth(date)}`} onOpen={() => onPick(date)} /> : null;
      }),
    card: <HomeCard day={day} onEdit={() => setOpen("edit")} onPrint={() => setOpen("print")} onTrends={us.partner && done.length > 0 ? onTrends : undefined} today={today} marks={marks} onMark={setMarks} />,
    sheets: open === "edit" ? <HomeEdit onClose={close} /> : open === "print" && <HomePrint today={today} onClose={close} />,
  };
}
