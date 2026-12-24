"use client";

import { useEffect, useState } from "react";
import { useData } from "@/data/DataProvider";
import type { Entry } from "@/data/store";
import type { Row } from "@/data/tables";
import { StoolLine } from "./DayScreen";
import { Icon, SymptomIcon } from "./icons";
import { Confirm, Sheet, useBackCloses } from "./Sheet";
import type { Stool } from "./stool";
import { strengthText } from "./symptoms";
import { write } from "./time";

/** Changes that couldn't be sent by themselves. Both versions are shown, and
 * neither replaces the other before the person has chosen. */
export function Problems({ problems, onClose }: { problems: Entry[]; onClose: () => void }) {
  const { answer, rows } = useData();
  const nameOf = (row: Row | null) => String(rows("symptom_items").find((item) => item.id === row?.item_id)?.name ?? "Symptom");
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
          const symptom = entry.table === "symptom_logs" ? nameOf(row) : null;
          const what = symptom ?? "Stool";
          return (
            <section key={`${entry.table}${entry.key}`} className={`problem c-${symptom === null ? "stool" : "symptoms"}`}>
              <h3>{row ? `${what}, ${write(String(row.date), { weekday: "short", day: "numeric", month: "short" })}` : what}</h3>
              {problem.kind === "clash" ? (
                <>
                  <p>Changed here and on another device.</p>
                  <Version name="Here" row={entry.row} symptom={symptom} />
                  <Version name="Other device" row={problem.theirs} symptom={symptom} />
                  <div className="choose">
                    <button onClick={() => void give(entry, "keep mine")}>Keep mine</button>
                    <button onClick={() => void give(entry, "take theirs")}>Keep the other</button>
                  </div>
                </>
              ) : (
                <>
                  <p>It is still on this phone, but the database didn’t accept it: {problem.message}</p>
                  <Version name="Here" row={entry.row} symptom={symptom} />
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

function Version({ name, row, symptom }: { name: string; row: Row | null; symptom: string | null }) {
  return (
    <div className="version">
      <small>{name}</small>
      <div className="row">{!row ? <span>Deleted</span> : symptom === null ? <StoolLine stool={row as Stool} /> : <SymptomLine name={symptom} row={row} />}</div>
    </div>
  );
}

function SymptomLine({ name, row }: { name: string; row: Row }) {
  const strength = strengthText(row);
  return (
    <>
      <span className="tile on">
        <SymptomIcon name={name} />
      </span>
      <span>{strength.charAt(0).toUpperCase() + strength.slice(1)}</span>
    </>
  );
}
