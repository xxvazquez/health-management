"use client";

import { useEffect, useState } from "react";
import { useData } from "@/data/DataProvider";
import type { Entry } from "@/data/store";
import { MISSING_LINK } from "@/data/sync";
import type { Row } from "@/data/tables";
import { AREA_NAMES, AREAS, isShown } from "./areas";
import { daysShown } from "./daysShown";
import { doneFrom, homeSettings, routineSettings, settingsInWords, taskInWords, writeDone } from "./home/home";
import { useHome } from "./home/useHome";
import { layoutOf, layoutText } from "./parts/layout";
import { choicesOf, OWN, sectionOf, SECTIONS, STOOL_SHEET, type OwnSection } from "./stool/arrange";
import { StoolLine } from "./stool/StoolLine";
import { Press } from "./parts/Button";
import { Icon } from "./parts/icons";
import { NotSaved } from "./parts/NotSaved";
import { Line } from "./parts/Row";
import { Section } from "./parts/Section";
import { Confirm, Sheet } from "./parts/Sheet";
import { namesFrom, type Naming, type Stool } from "./stool/stool";
import { wholeDay } from "./time";
import { useWorkout } from "./workout/useWorkout";
import { amount, exercisesFrom, type Exercise, type Lift } from "./workout/workout";

type Data = ReturnType<typeof useData>;

/** Changes that couldn't be sent by themselves. Both versions are shown, and
 * neither replaces the other before the person has chosen. */
export function Problems({ problems, onClose }: { problems: Entry[]; onClose: () => void }) {
  const { answer, rows } = useData();
  const [discarding, setDiscarding] = useState<Entry | null>(null);
  const [failed, setFailed] = useState(false);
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
      <Sheet title="Needs your answer" icon={<Icon name="attention" />} tone="app" onClose={onClose}>
        {failed && <NotSaved />}
        {problems.map((entry) => {
          const problem = entry.problem!;
          const theirs = problem.kind === "clash" ? problem.theirs : entry.base;
          const row = entry.row ?? theirs;
          const [mine, other] = differences(entry, theirs, rows);
          return (
            <Section key={`${entry.table}${entry.key}`} className={`problem c-${toneOf(entry)}`} heading={titleOf(entry, row)}>
              {problem.kind === "clash" ? (
                <>
                  <p>Changed here and on another device.</p>
                  <Version name="Here" row={entry.row} text={mine} />
                  <Version name="Other device" row={problem.theirs} text={other} />
                  <div className="choose">
                    <Press onClick={() => void give(entry, "keep mine")}>Keep mine</Press>
                    <Press onClick={() => void give(entry, "take theirs")}>Keep the other</Press>
                  </div>
                </>
              ) : (
                <>
                  <p>
                    {!entry.row && problem.code === MISSING_LINK
                      ? "It has records from another phone by now, so it can’t be deleted."
                      : `It is still on this phone, but the database didn’t accept it (${problem.code}).`}
                  </p>
                  <Version name="Here" row={entry.row} text={mine} />
                  <div className="choose">
                    <Press onClick={() => void give(entry, "try again")}>Try again</Press>
                    <Press bad onClick={() => setDiscarding(entry)}>Discard</Press>
                  </div>
                </>
              )}
            </Section>
          );
        })}
      </Sheet>
      {discarding && <Confirm question="Discard this change?" action="Discard" onYes={() => void give(discarding, "discard")} onNo={() => setDiscarding(null)} />}
    </>
  );
}

const isWorkout = ({ table }: Entry) => table === "workout_logs" || table === "workout_items" || table === "categories";

const isHome = ({ table }: Entry) => table.startsWith("home_");
const isRoutine = ({ table, row, base }: Entry) => table === "home_tasks" && (row ?? base)?.is_shared === false;
const toneOf = (entry: Entry) => (entry.table === "user_preferences" ? "app" : isRoutine(entry) ? "routines" : isHome(entry) ? "home" : isWorkout(entry) ? "workout" : "stool");

function titleOf(entry: Entry, row: Row | null): string {
  if (entry.table === "user_preferences") return "Your arrangement";
  if (entry.table === "home_tasks") return `${isRoutine(entry) ? "Routines" : "Our home"}, ${String(row?.name ?? "a task")}`;
  if (isHome(entry)) return "Our home";
  const kind = isWorkout(entry) ? "Workout" : "Stool";
  if (entry.table !== "stool_logs" && entry.table !== "workout_logs") return `Edit ${kind.toLowerCase()}`;
  return row ? `${kind}, ${wholeDay(String(row.date))}` : kind;
}

/** Everything a person can arrange, in words. */
function arranged(preferences: Row | null, rows: Data["rows"]): string[] {
  const now = preferences ?? undefined;
  const order = (name: string, words: string[]) => `${name}: ${words.join(", ")}`;
  return [
    layoutText(STOOL_SHEET, layoutOf(STOOL_SHEET, now)),
    ...(Object.keys(OWN) as OwnSection[]).map((section) => order(SECTIONS[section], choicesOf(section, rows("stool_options"), now).map((choice) => choice.name))),
    order("Exercises", exercisesFrom(rows("workout_items"), now).map((exercise) => exercise.name)),
    ...AREA_NAMES.map((area) => `${AREAS[area].name}: ${isShown(now, area) ? "shown" : "hidden"}`),
    `Days at the top: ${daysShown(now)}`,
    ...settingsInWords(routineSettings(now, [])).map((line) => `Routines: ${line}`),
  ];
}

/** Two versions in words, each with only what isn't the same in the other. Nothing where a record is short enough to show whole. */
function differences({ table, row: mine }: Entry, theirs: Row | null, rows: Data["rows"]): [string?, string?] {
  const words = table === "user_preferences" ? (row: Row | null) => arranged(row, rows) : table === "home_settings" ? (row: Row | null) => settingsInWords(homeSettings(row ? [row] : [])) : table === "home_tasks" ? (row: Row | null) => (row ? [`Name: ${String(row.name)}`, ...taskInWords(row)] : []) : null;
  if (!words) return [];
  const [a, b] = [words(mine), words(theirs)];
  const only = (these: string[], those: string[]) => these.filter((line, i) => line !== those[i]).join(". ") || "A setting that this version doesn’t show";
  return [only(a, b), only(b, a)];
}

/** What was offered or lifted, in words. */
function summary(row: Row, exercises: Exercise[], nameOf: Naming): string {
  if ("weight_kg" in row) {
    const exercise = exercises.find((other) => other.id === row.item_id);
    return exercise ? `${exercise.name}, ${amount(row as Lift, exercise)}` : String(row.weight_kg);
  }
  if ("name" in row) return "is_archived" in row ? `${String(row.name)}, ${row.is_archived ? "archived" : "in use"}` : String(row.name);
  return `${nameOf(sectionOf(row.kind), String(row.label))}, ${row.is_archived ? "archived" : "in use"}`;
}

/** One side of a change. `text` says it in words already. */
function Version({ name, row, text }: { name: string; row: Row | null; text?: string }) {
  const { exercises } = useWorkout();
  const { rows } = useData();
  const { us, tasks, names } = useHome("home");
  const { tasks: routines } = useHome("routines");
  const [did] = row && "covers" in row ? doneFrom([row], us) : [];
  const done = did && `${[...tasks, ...routines].find((task) => task.id === did.taskId)?.name ?? "A task"}, ${names[did.who]}, ${writeDone(did, did.date)}`;
  return (
    <div className="version">
      <small>{name}</small>
      <Line>{!row ? <span>Deleted</span> : "bristol_scores" in row ? <StoolLine stool={row as Stool} /> : <span>{text ?? done ?? summary(row, exercises, namesFrom(rows("user_preferences")[0]))}</span>}</Line>
    </div>
  );
}
