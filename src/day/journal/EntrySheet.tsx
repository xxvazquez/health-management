"use client";

import { useRef, useState, type RefObject } from "react";
import { useData } from "@/data/DataProvider";
import { Field, Fields } from "../parts/Fields";
import { NotSaved } from "../parts/NotSaved";
import { PastWheels } from "../parts/PastWheels";
import { Section } from "../parts/Section";
import { Confirm, RecordTools, Sheet, Tools } from "../parts/Sheet";
import { TimeButton } from "../parts/TimeButton";
import { Icon } from "../parts/icons";
import { useCloseWhenGone, useEdits } from "../parts/useSaving";
import { clearYear, clockOf, dayOf, earlierDay, momentOf, wholeDay } from "../time";
import { clockIn, type Entry } from "./journal";
import { WritingBox, WritingButtons, Written, type Writer } from "./Written";

/** Now, or the same hour of an earlier day. */
function momentOn(day: string) {
  const now = new Date();
  return dayOf(now) === day ? now.toISOString() : momentOf(day, clockOf(now.toISOString()));
}

/** One entry, saved while it is written. A new one on `day` opens to write, and one with an `id` to read. */
export function EntrySheet({ id: given, day, today, field, onClose }: { id?: string; day: string; today: string; field?: RefObject<HTMLDivElement | null>; onClose: () => void }) {
  const { rows, read, save } = useData();
  const [fresh] = useState<Entry>(() => ({ id: given ?? crypto.randomUUID(), date: day, title: null, body: "", created_at: momentOn(day) }));
  const { id } = fresh;
  /** Whether it is among the records yet. A new one is from its first word on. */
  const [kept, setKept] = useState(given !== undefined);
  const made = useRef(kept);
  const stored = (rows("journal_entries") as unknown as Entry[]).find((entry) => entry.id === id);
  const { edits, failed, inTurn, store, change, type, drop } = useEdits<Entry>(async (now) => {
    const { body, ...others } = now;
    const empty = !body?.trim();
    // Without a word there is nothing to keep yet, and what was there stays until it is deleted.
    const worth = empty ? others : now;
    if (made.current ? Object.keys(worth).length === 0 : empty) return {};
    const values = "title" in worth ? { ...worth, title: worth.title?.trim() ? worth.title : null } : worth;
    await save([made.current ? { table: "journal_entries", edit: { ...values, id } } : { table: "journal_entries", row: { ...fresh, ...values } }]);
    made.current = true;
    setKept(true);
    return worth;
  });
  const entry: Entry = { ...(stored ?? fresh), ...edits };
  const [titled] = useState(Boolean(entry.title));
  const [editing, setEditing] = useState(!given);
  const [writer, setWriter] = useState<Writer | null>(null);
  const [timing, setTiming] = useState(false);
  const [asking, setAsking] = useState(false);
  useCloseWhenGone(kept && !stored, onClose);

  const empty = entry.body.trim() === "";
  const done = async () => {
    if (empty && made.current) setAsking(true);
    else if (await store()) onClose();
  };
  const remove = async () => {
    setAsking(false);
    const removed = await inTurn(async () => {
      if (made.current && (await read("journal_entries")).some((row) => row.id === id)) await save([{ table: "journal_entries", remove: { id } }]);
      drop();
      return true;
    });
    if (removed) onClose();
  };
  const bin = () => (empty && !kept ? onClose() : setAsking(true));
  const clock = clockIn(entry);
  const time = <TimeButton day={false} clock={clock || "Add time"} open={timing} onTurn={() => setTiming(!timing)} />;
  if (kept && !stored) return null;
  return (
    <>
      <Sheet
        writing={editing}
        foot={editing && writer && <WritingButtons {...writer} />}
        title={given ? `${wholeDay(entry.date)}${clearYear(entry.date, today) ? "" : ` ${entry.date.slice(2, 4)}`}` : "New entry"}
        icon={null}
        tone="journal"
        onClose={() => void done()}
        left={
          given ? (
            <RecordTools fresh={false} editing={editing} onCancel={bin} onDelete={bin} onEdit={() => setEditing(true)} />
          ) : (
            <Tools>
              <button aria-label="Delete" onClick={bin}>
                <Icon name="bin" />
              </button>
            </Tools>
          )
        }
      >
        {failed && <NotSaved onRetry={() => void store()} />}
        {editing ? (
          <Section heading={given ? "Entry" : earlierDay(entry.date, today) || "Today"} keep={null} end={time}>
            {timing && <PastWheels day={entry.date} clock={clock || clockOf(new Date().toISOString())} momentAt={(at) => momentOf(entry.date, at)} onChange={(at) => change({ created_at: momentOf(entry.date, at) })} />}
            {titled && (
              <Fields>
                <Field label="Title">
                  <input value={entry.title ?? ""} autoComplete="off" onChange={(event) => type({ title: event.target.value })} />
                </Field>
              </Fields>
            )}
            <WritingBox field={field} text={entry.body} onText={(body) => type({ body })} onLeft={() => void store()} onWriter={setWriter} />
          </Section>
        ) : (
          <Section heading={entry.title || "Entry"} keep={null} end={clock && <small>{clock}</small>}>
            <Written body={entry.body} />
          </Section>
        )}
      </Sheet>
      {asking && <Confirm question="Delete this entry?" note={empty ? "It has no words any more." : undefined} action="Delete" refuse={empty ? "Keep writing" : undefined} onYes={() => void remove()} onNo={() => setAsking(false)} />}
    </>
  );
}
