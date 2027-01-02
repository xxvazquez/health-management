import { useContext, useEffect, useRef, useState } from "react";
import { useData } from "@/data/DataProvider";
import type { Chosen } from "../parts/onDay";
import { Note } from "../parts/Note";
import { NotSaved } from "../parts/NotSaved";
import { useInTurn, useStoreWhenHidden } from "../parts/useSaving";
import { noteOf, saveNote } from "./symptoms";
import { WhichCard } from "./useSymptoms";

const REST_MS = 700;

/** The one note of a day for its card, saved while it is typed. On an earlier day it asks first, as a tap does. */
export function DayNote({ day, today, record }: Pick<Chosen, "day" | "today" | "record">) {
  const { rows, save } = useData();
  const card = useContext(WhichCard);
  const stored = noteOf(rows("checkins"), day, card);
  const [typed, setTyped] = useState<string | null>(null);
  const latest = useRef(typed);
  const rest = useRef(0);
  const [sure, setSure] = useState(day === today);
  const { failed, inTurn } = useInTurn();
  const store = () => {
    window.clearTimeout(rest.current);
    return inTurn(async () => {
      const now = latest.current;
      if (now === null) return true;
      await save([saveNote(day, now, card)]);
      // What was typed meanwhile is saved by the next one.
      if (latest.current === now) show(null);
      return true;
    });
  };
  const show = (next: string | null) => {
    latest.current = next;
    setTyped(next);
  };
  useStoreWhenHidden(store);
  const leaving = useRef(store);
  useEffect(() => {
    leaving.current = store;
  });
  // Another day was chosen, or the card was closed.
  useEffect(() => () => void leaving.current(), []);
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
        note={typed ?? stored}
        onNote={(note) => {
          show(note);
          window.clearTimeout(rest.current);
          rest.current = window.setTimeout(() => void store(), REST_MS);
        }}
        onEnter={enter}
        onLeft={() => void store()}
      />
    </>
  );
}
