"use client";

import { useState } from "react";
import { useData } from "@/data/DataProvider";
import { Hint, Quiet } from "../parts/Message";
import { NotSaved } from "../parts/NotSaved";
import { Row, Tile } from "../parts/Row";
import { Confirm } from "../parts/Sheet";
import { useChanges } from "../parts/useSaving";
import { some } from "../../../supabase/functions/_shared/records";
import { pastDay, pastDays } from "../time";
import { byDayFrom, leftOut, newFrom, readCopied, type Copied } from "./pressure";

/** Brings in what the Shortcut copied from Apple Health. It says how many are new and of when before any is saved, and never changes one that is there. */
export function PasteRow({ today, onSaved }: { today: string; onSaved: () => void }) {
  const { owner, read } = useData();
  const { failed, change } = useChanges();
  const [found, setFound] = useState<{ copied: Copied[]; fresh: number; note: string } | null>(null);
  const [wrong, setWrong] = useState<string | null>(null);
  const [told, setTold] = useState<string | null>(null);
  const paste = async () => {
    setWrong(null);
    setTold(null);
    let text: string;
    try {
      // An iPhone asks first, with a small Paste beside the finger.
      text = await navigator.clipboard.readText();
    } catch {
      return setWrong("Nothing was pasted. Tap again, then tap Paste.");
    }
    const copied = readCopied(text);
    if (typeof copied === "string") return setWrong(copied);
    const { readings, single, odd } = copied;
    const fresh = await newFrom(readings, await read("blood_pressure"), owner);
    const note = leftOut(readings.length - fresh.length, single, odd);
    const days = [...byDayFrom(fresh).keys()];
    const when = days.length > 1 ? pastDays(days[0], days[days.length - 1], today) : days.length > 0 && pastDay(days[0], today);
    if (when) setFound({ copied: readings, fresh: fresh.length, note: `Measured ${when}. ${note}`.trim() });
    else setTold(`Nothing new. ${note}`);
  };
  const keep = async (copied: Copied[]) => {
    setFound(null);
    let saved = 0;
    const done = await change(async () => {
      const fresh = await newFrom(copied, await read("blood_pressure"), owner);
      saved = fresh.length;
      return fresh.map((row) => ({ table: "blood_pressure" as const, row }));
    });
    if (!done) return;
    setTold(`${some(saved, "reading")} saved.`);
    onSaved();
  };
  return (
    <>
      <Row picture={<Tile icon="paste" />} name="Paste from Health" onClick={() => void paste()} />
      {failed && <NotSaved hint="Paste again." />}
      {wrong && <Hint>{wrong}</Hint>}
      {told && (
        <div role="status">
          <Quiet>{told}</Quiet>
        </div>
      )}
      {found && <Confirm question={`Save ${some(found.fresh, "new reading")}?`} note={found.note} action="Save" undoable onYes={() => void keep(found.copied)} onNo={() => setFound(null)} />}
    </>
  );
}
