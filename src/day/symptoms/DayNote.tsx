import { useContext, useState } from "react";
import { useData } from "@/data/DataProvider";
import type { Chosen } from "../parts/onDay";
import { Note } from "../parts/Note";
import { NotSaved } from "../parts/NotSaved";
import { useEdits } from "../parts/useSaving";
import { noteOf, saveNote } from "./symptoms";
import { WhichCard } from "./useSymptoms";

/** The one note of a day for its card, saved while it is typed. On an earlier day it asks first, as a tap does. */
export function DayNote({ day, today, record }: Pick<Chosen, "day" | "today" | "record">) {
  const { rows, save } = useData();
  const card = useContext(WhichCard);
  const stored = noteOf(rows("checkins"), day, card);
  const { edits, failed, store, type } = useEdits<{ note: string }>(async (now) => {
    await save([saveNote(day, now.note!, card)]);
    return now;
  });
  const [sure, setSure] = useState(day === today);
  /** On an earlier day nothing is typed before the question is answered. */
  const enter = (box: HTMLTextAreaElement) => {
    let allowed = sure;
    if (!sure)
      record(() => {
        allowed = true;
        setSure(true);
      });
    if (!allowed) box.blur();
  };
  return (
    <>
      {failed && <NotSaved onRetry={() => void store()} />}
      <Note
        keep={`${card} note`}
        note={edits.note ?? stored}
        onNote={(note) => type({ note })}
        onEnter={enter}
        onLeft={() => void store()}
      />
    </>
  );
}
