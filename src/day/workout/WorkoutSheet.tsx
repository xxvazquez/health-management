"use client";

import { useEffect, useRef, useState } from "react";
import { useData } from "@/data/DataProvider";
import { Boxes } from "../parts/Boxes";
import { Facts } from "../parts/Facts";
import { Icon } from "../parts/icons";
import { NotSaved } from "../parts/NotSaved";
import { Confirm, Sheet, useBackCloses } from "../parts/Sheet";
import { write } from "../time";
import { ExerciseIcon } from "./ExerciseIcon";
import { useWorkout } from "./useWorkout";
import { amount, readAmount, rounded, unitOf, type Exercise } from "./workout";

const ANOTHER = "another";

interface At {
  id: string;
  kept?: number;
  fresh: boolean;
}

/** One exercise on one day. A new weight starts from the last one and is kept
 * on every way out but Cancel. A saved one opens to read, so that no tap
 * changes it by accident. */
export function WorkoutSheet({ exercise, day, today, id, onClose }: { exercise: Exercise; day: string; today: string; id?: string; onClose: () => void }) {
  const { save } = useData();
  const { lifts } = useWorkout();
  /** The weight on screen. `kept` is its saved value, once it is a record. */
  const [at, setAt] = useState<At>(() => ({ id: id ?? crypto.randomUUID(), kept: lifts.find((lift) => lift.id === id)?.weight_kg, fresh: id === undefined }));
  const [editing, setEditing] = useState(id === undefined);
  const [typed, setTyped] = useState<string | null>(null);
  const [wrong, setWrong] = useState(false);
  const [failed, setFailed] = useState(false);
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

  const latest = useRef({ at, text });
  useEffect(() => {
    latest.current = { at, text };
  });
  const queue = useRef<Promise<boolean>>(Promise.resolve(true));
  /** Saves the weight on screen if it isn't yet. False when it couldn't be, or isn't a weight. */
  const store = (next = latest.current.text): Promise<boolean> => {
    queue.current = queue.current.then(async () => {
      const now = latest.current.at;
      if (now.kept === undefined && !next.trim()) return true;
      const value = readAmount(next);
      setWrong(value === null);
      if (value === null) return false;
      if (value === now.kept) return true;
      try {
        await save([now.kept !== undefined ? { table: "workout_logs", edit: { id: now.id, weight_kg: value } } : { table: "workout_logs", row: { id: now.id, item_id: exercise.id, date: day, weight_kg: value } }]);
        latest.current = { ...latest.current, at: { ...now, kept: value } };
        setAt(latest.current.at);
        setFailed(false);
        return true;
      } catch {
        setFailed(true);
        return false;
      }
    });
    return queue.current;
  };
  const type = (next: string) => {
    latest.current = { ...latest.current, text: next };
    setTyped(next);
    setWrong(false);
  };
  const step = (by: number) => {
    const next = (readAmount(latest.current.text) ?? 0) + by;
    if (next <= 0) return;
    type(String(rounded(next)));
    void store();
  };

  const latestStore = useRef(store);
  useEffect(() => {
    latestStore.current = store;
  });
  useEffect(() => {
    const leaving = () => document.visibilityState === "hidden" && void latestStore.current();
    document.addEventListener("visibilitychange", leaving);
    return () => document.removeEventListener("visibilitychange", leaving);
  }, []);

  // Deleted elsewhere while it was open here.
  const gone = at.kept !== undefined && !stored;
  useEffect(() => {
    if (gone) onClose();
  }, [gone, onClose]);

  /** Goes to another weight of that day, or with none given to a new one. */
  const go = async (other?: string) => {
    if (!(await store())) return;
    const next: At = { id: other ?? crypto.randomUUID(), kept: that.find((lift) => lift.id === other)?.weight_kg, fresh: other === undefined };
    latest.current = { at: next, text: next.kept === undefined ? latest.current.text : String(next.kept) };
    setPlaces(there.includes(at.id) ? there : [...there, at.id]);
    setAt(next);
    setTyped(latest.current.text);
    if (!other) setEditing(true);
  };
  const leave = async () => {
    if (await store()) onClose();
  };
  const remove = async () => {
    setAsking(false);
    await queue.current;
    if (latest.current.at.kept === undefined) return onClose();
    try {
      await save([{ table: "workout_logs", remove: { id: at.id } }]);
      onClose();
    } catch {
      setFailed(true);
    }
  };
  useBackCloses(true, () => {
    void leave();
    return false;
  });

  if (gone) return null;
  const facts = [
    ...(!editing && stored ? [{ name: unit.title, value: amount(stored, exercise) }] : []),
    ...(!editing || day !== today ? [{ name: "Day", value: write(day, { weekday: "long", day: "numeric", month: "long" }) }] : []),
    ...(before ? [{ name: "Time before", value: `${amount(before, exercise)}, ${write(before.date, { day: "numeric", month: "short" })}` }] : []),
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
        left={
          at.fresh ? (
            <button onClick={() => void remove()}>Cancel</button>
          ) : (
            <span className="tools">
              <button aria-label="Delete" onClick={() => setAsking(true)}>
                <Icon name="bin" />
              </button>
              {!editing && (
                <button aria-label="Edit" onClick={() => setEditing(true)}>
                  <Icon name="pencil" />
                </button>
              )}
            </span>
          )
        }
        right={<button onClick={() => void leave()}>Done</button>}
      >
        {failed && <NotSaved onRetry={() => void store()} />}
        {editing && (
          <section>
            <h3>
              {unit.title}
              <small>{unit.short}</small>
            </h3>
            <div className="tiles plain" role="group" aria-label={unit.title}>
              {by(-more)}
              {by(-less)}
              <input
                className="tile amount"
                aria-label={`${unit.title} in ${unit.short}`}
                aria-invalid={wrong}
                inputMode="decimal"
                enterKeyHint="done"
                autoComplete="off"
                value={text}
                onFocus={(event) => event.target.select()}
                onChange={(event) => type(event.target.value)}
                onBlur={() => void store()}
                onKeyDown={(event) => event.key === "Enter" && event.currentTarget.blur()}
              />
              {by(less)}
              {by(more)}
            </div>
            {wrong && (
              <p className="hint" role="alert">
                Enter a number above 0.
              </p>
            )}
          </section>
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
