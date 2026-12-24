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
import { useWorkout } from "./workout/useWorkout";
import { amount, type Exercise, type Lift } from "./workout/workout";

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
            <section key={`${entry.table}${entry.key}`} className={`problem c-${isWorkout(entry) ? "workout" : "stool"}`}>
              <h3>{titleOf(entry, row)}</h3>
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

const isWorkout = ({ table }: Entry) => table === "workout_logs" || table === "workout_items" || table === "categories";

function titleOf(entry: Entry, row: Row | null): string {
  const kind = isWorkout(entry) ? "Workout" : "Stool";
  if (entry.table !== "stool_logs" && entry.table !== "workout_logs") return `Edit ${kind.toLowerCase()}`;
  return row ? `${kind}, ${write(String(row.date), { weekday: "short", day: "numeric", month: "short" })}` : kind;
}

/** What was arranged, offered or lifted, in words. */
function summary(row: Row, exercises: Exercise[]): string {
  if ("weight_kg" in row) {
    const exercise = exercises.find((other) => other.id === row.item_id);
    return exercise ? `${exercise.name}, ${amount(row as Lift, exercise)}` : String(row.weight_kg);
  }
  if ("name" in row) return "is_archived" in row ? `${String(row.name)}, ${row.is_archived ? "archived" : "in use"}` : String(row.name);
  if ("label" in row) return `${shown(String(row.label))}, ${row.is_archived ? "archived" : "in use"}`;
  return layoutText(STOOL_SHEET, layoutOf(STOOL_SHEET, row));
}

function Version({ name, row }: { name: string; row: Row | null }) {
  const { exercises } = useWorkout();
  return (
    <div className="version">
      <small>{name}</small>
      <Line>{!row ? <span>Deleted</span> : "bristol_scores" in row ? <StoolLine stool={row as Stool} /> : <span>{summary(row, exercises)}</span>}</Line>
    </div>
  );
}
