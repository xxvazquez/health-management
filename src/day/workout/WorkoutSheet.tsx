"use client";

import { useEffect, useRef, useState } from "react";
import { useData } from "@/data/DataProvider";
import { Boxes, BoxRow } from "../parts/Boxes";
import { Word } from "../parts/Button";
import { Earlier } from "../parts/Earlier";
import { Facts } from "../parts/Facts";
import { Icon } from "../parts/icons";
import { Hint } from "../parts/Message";
import { NotSaved } from "../parts/NotSaved";
import { Section } from "../parts/Section";
import { Confirm, RecordTools, Sheet, useBackCloses } from "../parts/Sheet";
import { useCloseWhenGone, useInTurn, useStoreWhenHidden } from "../parts/useSaving";
import { dayAndMonth, wholeDay } from "../time";
import { ExerciseIcon } from "./ExerciseIcon";
import { useWorkout } from "./useWorkout";
import { ANOTHER, amount, readAmount, rounded, unitOf, type Exercise } from "./workout";

interface At {
  id: string;
  kept?: number;
  fresh: boolean;
}

/** One exercise on one day. A new weight starts from the last one. Done keeps
 * it as it stands; every other way out keeps it only if it was changed, so that
 * looking records nothing. Cancel takes it away. A saved one opens to read, so that no tap
 * changes it by accident. */
export function WorkoutSheet({ exercise, day, today, id, onClose }: { exercise: Exercise; day: string; today: string; id?: string; onClose: () => void }) {
  const { save } = useData();
  const { lifts } = useWorkout();
  /** The weight on screen. `kept` is its saved value, once it is a record. */
  const [at, setAt] = useState<At>(() => ({ id: id ?? crypto.randomUUID(), kept: lifts.find((lift) => lift.id === id)?.weight_kg, fresh: id === undefined }));
  const [editing, setEditing] = useState(id === undefined);
  const [typed, setTyped] = useState<string | null>(null);
  const [wrong, setWrong] = useState(false);
  const { failed, inTurn } = useInTurn();
  const [asking, setAsking] = useState(false);
  const unit = unitOf(exercise.unit);

  const mine = lifts.filter((lift) => lift.item_id === exercise.id);
  const that = mine.filter((lift) => lift.date === day);
  const before = mine.filter((lift) => lift.date < day).at(-1);
  const stored = that.find((lift) => lift.id === at.id);
  // Changing a weight makes it the newest. The boxes keep their places meanwhile.
  const [places, setPlaces] = useState(() => that.map((lift) => lift.id));
  const there = [...places.filter((other) => that.some((lift) => lift.id === other)), ...that.map((lift) => lift.id).filter((other) => !places.includes(other))];
  const start = stored ?? that.at(-1) ?? before;
  const text = typed ?? (start ? String(start.weight_kg) : "");

  const latest = useRef({ at, text, touched: false });
  useEffect(() => {
    latest.current = { ...latest.current, at, text };
  });
  /** Saves the weight on screen if it isn't yet. One that was only looked at is saved when `asked`.
   * False when it couldn't be, or isn't a weight. */
  const store = (asked = false) =>
    inTurn(async () => {
      const { at: now, text: next, touched } = latest.current;
      if (now.kept === undefined && (!next.trim() || !(asked || touched))) return true;
      const value = readAmount(next);
      setWrong(value === null);
      if (value === null) return false;
      if (value === now.kept) return true;
      await save([now.kept !== undefined ? { table: "workout_logs", edit: { id: now.id, weight_kg: value } } : { table: "workout_logs", row: { id: now.id, item_id: exercise.id, date: day, weight_kg: value } }]);
      latest.current = { ...latest.current, at: { ...now, kept: value } };
      setAt(latest.current.at);
      return true;
    });
  const type = (next: string) => {
    latest.current = { ...latest.current, text: next, touched: true };
    setTyped(next);
    setWrong(false);
  };
  const step = (by: number) => {
    const next = (readAmount(latest.current.text) ?? 0) + by;
    if (next <= 0) return;
    type(String(rounded(next)));
    void store();
  };

  useStoreWhenHidden(store);
  const gone = at.kept !== undefined && !stored;
  useCloseWhenGone(gone, onClose);

  /** Goes to another weight of that day, or with none given to a new one. */
  const go = async (other?: string) => {
    if (!(await store())) return;
    const next: At = { id: other ?? crypto.randomUUID(), kept: that.find((lift) => lift.id === other)?.weight_kg, fresh: other === undefined };
    latest.current = { at: next, text: next.kept === undefined ? latest.current.text : String(next.kept), touched: false };
    setPlaces(there.includes(at.id) ? there : [...there, at.id]);
    setAt(next);
    setTyped(latest.current.text);
    if (!other) setEditing(true);
  };
  const leave = async (asked = false) => {
    if (await store(asked)) onClose();
  };
  const remove = async () => {
    setAsking(false);
    const removed = await inTurn(async () => {
      if (latest.current.at.kept !== undefined) await save([{ table: "workout_logs", remove: { id: at.id } }]);
      return true;
    });
    if (removed) onClose();
  };
  useBackCloses(true, () => {
    void leave();
    return false;
  });

  if (gone) return null;
  const facts = [
    ...(!editing && stored ? [{ name: unit.title, value: amount(stored, exercise) }] : []),
    ...(!editing ? [{ name: "Day", value: wholeDay(day) }] : []),
    ...(before ? [{ name: "Previous", value: `${amount(before, exercise)}, ${dayAndMonth(before.date)}` }] : []),
  ];
  const [more, less] = unit.steps;
  const by = (change: number) => (
    <button key={change} aria-label={`${Math.abs(change)} ${unit.short} ${change < 0 ? "less" : "more"}`} disabled={(readAmount(text) ?? 0) + change <= 0} onClick={() => step(change)}>
      <span className="tile">{`${change < 0 ? "−" : "+"}${Math.abs(change)}`}</span>
    </button>
  );
  return (
    <>
      <Sheet
        title={exercise.name}
        icon={<ExerciseIcon name={exercise.name} size={20} />}
        tone="workout"
        onClose={() => void leave()}
        left={<RecordTools fresh={at.fresh} editing={editing} onCancel={() => void remove()} onDelete={() => setAsking(true)} onEdit={() => setEditing(true)} />}
        right={<Word onClick={() => void leave(true)}>Done</Word>}
      >
        {failed && <NotSaved onRetry={() => void store(true)} />}
        {editing && <Earlier day={day} today={today} />}
        {editing && (
          <Section heading={unit.title} end={<small>{unit.short}</small>}>
            <BoxRow label={unit.title}>
              {by(-more)}
              {by(-less)}
              <input
                className="tile amount"
                aria-label={`${unit.title} in ${unit.short}`}
                aria-invalid={wrong}
                inputMode="decimal"
                enterKeyHint="done"
                autoComplete="off"
                placeholder="0"
                value={text}
                onFocus={(event) => event.target.select()}
                onChange={(event) => type(event.target.value)}
                onBlur={() => void store()}
                onKeyDown={(event) => event.key === "Enter" && event.currentTarget.blur()}
              />
              {by(less)}
              {by(more)}
            </BoxRow>
            {wrong && <Hint>Enter a number above 0.</Hint>}
          </Section>
        )}
        {there.length > 0 && (
          <Boxes
            heading={day === today ? "Today" : "That day"}
            words={[...there, ...(stored ? [ANOTHER] : [])]}
            chosen={[at.id]}
            name={(word) => (word === ANOTHER ? "Add another" : amount(that.find((lift) => lift.id === word)!, exercise))}
            inside={(word) => (word === ANOTHER ? <Icon name="plus" /> : that.find((lift) => lift.id === word)!.weight_kg)}
            onPick={(word) => word !== at.id && void go(word === ANOTHER ? undefined : word)}
          />
        )}
        {facts.length > 0 && <Facts facts={facts} />}
      </Sheet>
      {asking && stored && <Confirm question={`Delete ${amount(stored, exercise)}?`} action="Delete" onYes={() => void remove()} onNo={() => setAsking(false)} />}
    </>
  );
}
