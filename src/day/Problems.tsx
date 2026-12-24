"use client";

import { useEffect, useState } from "react";
import { useData } from "@/data/DataProvider";
import type { Entry } from "@/data/store";
import type { Row } from "@/data/tables";
import { layoutOf, layoutText } from "./parts/layout";
import { STOOL_SHEET } from "./stool/arrange";
import { StoolLine } from "./stool/StoolLine";
import { Press } from "./parts/Button";
import { Icon } from "./parts/icons";
import { NotSaved } from "./parts/NotSaved";
import { Line } from "./parts/Row";
import { Confirm, Sheet, useBackCloses } from "./parts/Sheet";
import { shown, type Stool } from "./stool/stool";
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
      <Sheet title="Needs your answer" icon={<Icon name="clock" />} tone="app" onClose={onClose}>
        {failed && <NotSaved />}
        {problems.map((entry) => {
          const problem = entry.problem!;
          const row = entry.row ?? (problem.kind === "clash" ? problem.theirs : entry.base);
          return (
            <section key={`${entry.table}${entry.key}`} className="problem c-stool">
              <h3>{entry.table !== "stool_logs" ? "Edit stool" : row ? `Stool, ${write(String(row.date), { weekday: "short", day: "numeric", month: "short" })}` : "Stool"}</h3>
              {problem.kind === "clash" ? (
                <>
                  <p>Changed here and on another device.</p>
                  <Version name="Here" row={entry.row} />
                  <Version name="Other device" row={problem.theirs} />
                  <div className="choose">
                    <Press onClick={() => void give(entry, "keep mine")}>Keep mine</Press>
                    <Press onClick={() => void give(entry, "take theirs")}>Keep the other</Press>
                  </div>
                </>
              ) : (
                <>
                  <p>It is still on this phone, but the database didn’t accept it ({problem.code}).</p>
                  <Version name="Here" row={entry.row} />
                  <div className="choose">
                    <Press onClick={() => void give(entry, "try again")}>Try again</Press>
                    <Press bad onClick={() => setDiscarding(entry)}>Discard</Press>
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

/** What was arranged or offered, in words. */
function summary(row: Row): string {
  if ("label" in row) return `${shown(String(row.label))}, ${row.is_archived ? "archived" : "in use"}`;
  return layoutText(STOOL_SHEET, layoutOf(STOOL_SHEET, row));
}

function Version({ name, row }: { name: string; row: Row | null }) {
  return (
    <div className="version">
      <small>{name}</small>
      <Line>{!row ? <span>Deleted</span> : "bristol_scores" in row ? <StoolLine stool={row as Stool} /> : <span>{summary(row)}</span>}</Line>
    </div>
  );
}
