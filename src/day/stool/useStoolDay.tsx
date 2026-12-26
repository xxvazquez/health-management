import { useMemo, useRef, useState } from "react";
import { useData } from "@/data/DataProvider";
import { AREAS } from "../areas";
import { Card, useFolding } from "../parts/Card";
import { DayBox } from "../parts/DayBox";
import { NotSaved } from "../parts/NotSaved";
import type { Chosen, OnDay } from "../parts/onDay";
import { clockOf, dayOf, momentOf } from "../time";
import { band, face, inOrder, typeText, type Stool } from "./stool";
import { StoolEdit } from "./StoolEdit";
import { TypeIcon } from "./stoolIcons";
import { StoolSheet, Types } from "./StoolSheet";

type Open = "edit" | { id: string; fresh: boolean };

/** Stool on Day. `onOpen` opens one of them, and `byDay` is for the calendar. */
export function useStoolDay({ today, dayNow, onTrends }: Chosen): OnDay & { byDay: Map<string, Stool[]>; onOpen: (stool: Stool) => void } {
  const { rows, save } = useData();
  const stools = rows("stool_logs") as Stool[];
  const byDay = useMemo(() => {
    const days = new Map<string, Stool[]>();
    for (const stool of inOrder(stools)) days.set(stool.date, [...(days.get(stool.date) ?? []), stool]);
    return days;
  }, [stools]);
  const [open, setOpen] = useState<Open | null>(null);
  const folding = useFolding();
  const [failed, setFailed] = useState(false);
  const close = () => setOpen(null);
  const onOpen = ({ id }: Stool) => setOpen({ id, fresh: false });

  // A second tap before the sheet is open belongs to the first.
  const adding = useRef(false);
  const add = async (type: number) => {
    if (adding.current) return;
    adding.current = true;
    // Right after three the screen may still show the day before.
    const now = new Date().toISOString();
    const date = dayNow();
    // An earlier day gets the same hour, to change if it was another.
    const stool: Stool = { id: crypto.randomUUID(), date, logged_at: date === dayOf(new Date(now)) ? now : momentOf(date, clockOf(now)), bristol_scores: [type], characteristics: [], hygiene: [], symptoms: [] };
    setFailed(false);
    try {
      await save([{ table: "stool_logs", row: stool }]);
      setOpen({ id: stool.id, fresh: true });
    } catch {
      setFailed(true);
    } finally {
      adding.current = false;
    }
  };

  return {
    byDay,
    onOpen,
    boxes: (date) =>
      byDay.get(date)?.map((stool) => <DayBox key={stool.id} tone={`t-${band(face(stool))}`} icon={<TypeIcon type={face(stool)} size={18} />} text={clockOf(stool.logged_at)} says={`${typeText(stool)} at ${clockOf(stool.logged_at)}`} onOpen={() => onOpen(stool)} />),
    card: (
      <Card title={AREAS.stool.name} icon={AREAS.stool.icon} tone="stool" onEdit={() => setOpen("edit")} onTrends={onTrends} {...folding}>
        {failed && <NotSaved hint="Tap the type again." />}
        <Types label={(type) => `Add stool type ${type}`} onPick={(type) => void add(type)} />
      </Card>
    ),
    sheets: open === "edit" ? <StoolEdit onClose={close} /> : open && <StoolSheet key={open.id} id={open.id} fresh={open.fresh} today={today} onClose={close} />,
  };
}
