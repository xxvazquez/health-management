"use client";

import { useEffect, useState } from "react";
import { useData } from "@/data/DataProvider";
import type { Entry } from "@/data/store";
import type { Row } from "@/data/tables";
import { StoolLine } from "./DayScreen";
import { Icon } from "./icons";
import { Confirm, Sheet, useBackCloses } from "./Sheet";
import type { Stool } from "./stool";
import { write } from "./time";

/** Changes that couldn't be sent by themselves. Both versions are shown, and
 * neither replaces the other before the person has chosen. */
export function Problems({ problems, onClose }: { problems: Entry[]; onClose: () => void }) {
  const { answer } = useData();
  const [discarding, setDiscarding] = useState<Entry | null>(null);
  const [failed, setFailed] = useState(false);
  useBackCloses(true, () => (onClose(), true));
  const none = problems.length === 0;
  useEffect(() => {
    if (none) onClose();
  }, [none, onClose]);
  const give = async (entry: Entry, reply: Parameters<typeof answer>[1]) => {
    setDiscarding(null);
    try {
      await answer(entry, reply);
      setFailed(false);
    } catch {
      setFailed(true);
    }
  };
  return (
    <>
      <Sheet title="Needs your answer" icon={<Icon name="clock" />} tone="app" onClose={onClose} right={<button onClick={onClose}>Done</button>}>
        {failed && (
          <p className="failed" role="alert">
            Not saved. Try again.
          </p>
        )}
        {problems.map((entry) => {
          const problem = entry.problem!;
          const row = entry.row ?? (problem.kind === "clash" ? problem.theirs : entry.base);
          return (
            <section key={`${entry.table}${entry.key}`} className="problem c-stool">
              <h3>{row ? `Stool, ${write(String(row.date), { weekday: "short", day: "numeric", month: "short" })}` : "Stool"}</h3>
              {problem.kind === "clash" ? (
                <>
                  <p>Changed here and on another device.</p>
                  <Version name="Here" row={entry.row} />
                  <Version name="Other device" row={problem.theirs} />
                  <div className="choose">
                    <button onClick={() => void give(entry, "keep mine")}>Keep mine</button>
                    <button onClick={() => void give(entry, "take theirs")}>Keep the other</button>
                  </div>
                </>
              ) : (
                <>
                  <p>It is still on this phone, but the database didn’t accept it: {problem.message}</p>
                  <Version name="Here" row={entry.row} />
                  <div className="choose">
                    <button onClick={() => void give(entry, "try again")}>Try again</button>
                    <button onClick={() => setDiscarding(entry)}>Discard</button>
                  </div>
                </>
              )}
            </section>
          );
        })}
      </Sheet>
      {discarding && <Confirm question="Discard this change?" action="Discard" onYes={() => void give(discarding, "discard")} onNo={() => setDiscarding(null)} />}
    </>
  );
}

function Version({ name, row }: { name: string; row: Row | null }) {
  return (
    <div className="version">
      <small>{name}</small>
      <div className="row">{row ? <StoolLine stool={row as Stool} /> : <span>Deleted</span>}</div>
    </div>
  );
}
