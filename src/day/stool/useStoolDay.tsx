import { useMemo, useRef, useState } from "react";
import { useData } from "@/data/DataProvider";
import { AREAS } from "../areas";
import { Card, useFolding } from "../parts/Card";
import { DayBox } from "../parts/DayBox";
import { NotSaved } from "../parts/NotSaved";
import type { Chosen, OnDay } from "../parts/onDay";
import { Section } from "../parts/Section";
import { unsavedIn } from "../parts/unsaved";
import { clockOf, dayOf, offsetAt } from "../time";
import { choiceBy } from "./arrange";
import { band, clockIn, face, inOrder, timed, typeText, type Stool } from "./stool";
import { StoolEdit } from "./StoolEdit";
import { TypeIcon } from "./stoolIcons";
import { StoolSheet, Types } from "./StoolSheet";

type Open = "edit" | { id: string; fresh: boolean };

/** Stool on Day. `onOpen` opens one of them, and `byDay` is for the calendar. */
export function useStoolDay({ today, dayNow, record, week, tools, log, onTrends }: Chosen): OnDay & { byDay: Map<string, Stool[]>; onOpen: (stool: Stool) => void } {
  const { owner, rows, save } = useData();
  const stools = rows("stool_logs") as Stool[];
  const byDay = useMemo(() => {
    const days = new Map<string, Stool[]>();
    for (const stool of inOrder(stools)) days.set(stool.date, [...(days.get(stool.date) ?? []), stool]);
    return days;
  }, [stools]);
  // A choice that was being written when the phone closed the app opens again.
  const [open, setOpen] = useState<Open | null>(() => (unsavedIn(owner, "stool", (id) => choiceBy(id, rows("stool_options"), rows("user_preferences")[0]) !== undefined) ? "edit" : null));
  const folding = useFolding("stool");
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
    const stool: Stool = { id: crypto.randomUUID(), date, ...(date === dayOf(new Date(now)) ? { logged_at: now, utc_offset: offsetAt(now) } : timed({ date }, clockOf(now))), bristol_scores: [type], characteristics: [], hygiene: [], symptoms: [] };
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
    card: (
      <Card title={AREAS.stool.name} icon={AREAS.stool.icon} tone="stool" tools={tools} onEdit={() => setOpen("edit")} onTrends={onTrends} {...folding}>
        {week((date) => byDay.get(date)?.map((stool) => <DayBox key={stool.id} tone={`t-${band(face(stool))}`} icon={<TypeIcon type={face(stool)} size={18} />} text={clockIn(stool)} says={`${typeText(stool)} at ${clockIn(stool)}`} onOpen={() => onOpen(stool)} />))}
        <Section {...log} keep="stool log">
          {failed && <NotSaved hint="Tap the type again." />}
          <Types label={(type) => `Add stool type ${type}`} onPick={(type) => record(() => void add(type))} />
        </Section>
      </Card>
    ),
    sheets: open === "edit" ? <StoolEdit onClose={close} /> : open && <StoolSheet key={open.id} id={open.id} fresh={open.fresh} today={today} onClose={close} />,
  };
}
