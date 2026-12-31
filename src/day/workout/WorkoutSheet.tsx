"use client";

import { Fragment, useEffect, useRef, useState } from "react";
import { useData } from "@/data/DataProvider";
import { Word } from "../parts/Button";
import { NotSaved } from "../parts/NotSaved";
import { Confirm, RecordTools, Sheet } from "../parts/Sheet";
import { Stepper } from "../parts/Stepper";
import { useCloseWhenGone, useInTurn, useStoreWhenHidden } from "../parts/useSaving";
import { dayAndMonth, earlierDay } from "../time";
import { OneWheel, RowWheel } from "../parts/Wheels";
import { ExerciseIcon } from "./ExerciseIcon";
import { useWorkout } from "./useWorkout";
import { lastBefore, amount, amountsFrom, rounded, unitOf, type Exercise } from "./workout";

interface At {
  id: string;
  kept?: number;
  fresh: boolean;
}

/** One exercise on one day. A new weight starts from the last one. Done keeps
 * it as it stands; every other way out keeps it only if it was changed, so that
 * looking records nothing. Cancel takes it away. A saved one opens to read, so that no tap
 * changes it by accident. The one that changes has less and more beside it, and the number itself rolls. A tap on it opens the wheel above, so that the number stays under the finger. */
export function WorkoutSheet({ exercise, day, today, id, onClose }: { exercise: Exercise; day: string; today: string; id?: string; onClose: () => void }) {
  const { save } = useData();
  const { lifts } = useWorkout();
  /** The weight on screen. `kept` is its saved value, once it is a record. */
  const [at, setAt] = useState<At>(() => ({ id: id ?? crypto.randomUUID(), kept: lifts.find((lift) => lift.id === id)?.weight_kg, fresh: id === undefined }));
  const [editing, setEditing] = useState(id === undefined);
  const [open, setOpen] = useState(false);
  const [chosen, setChosen] = useState<number | null>(null);
  const { failed, inTurn } = useInTurn();
  const [asking, setAsking] = useState(false);
  const unit = unitOf(exercise.unit);

  const mine = lifts.filter((lift) => lift.item_id === exercise.id);
  const that = mine.filter((lift) => lift.date === day);
  const before = lastBefore(mine, exercise.id, day);
  const stored = that.find((lift) => lift.id === at.id);
  // Changing a weight makes it the newest. The rows keep their places meanwhile.
  const [places, setPlaces] = useState(() => that.map((lift) => lift.id));
  const there = [...places.filter((other) => that.some((lift) => lift.id === other)), ...that.map((lift) => lift.id).filter((other) => !places.includes(other))];
  /** Every weight of the day once, with the one being changed among them, also before it is saved. */
  const shown = there.includes(at.id) ? there : [...there, at.id];
  const start = stored ?? that.at(-1) ?? before;
  /** Null for an exercise without a weight, until one is chosen. */
  const value = chosen ?? start?.weight_kg ?? null;
  /** What is on the wheel. It changes only for a number that isn't on it. Without a number it starts at 0, which is never recorded. */
  const [wheel, setWheel] = useState<number[]>([]);
  if (value === null ? wheel[0] !== 0 : wheel[0] === 0 || !wheel.includes(value)) setWheel(value === null ? [0, ...amountsFrom(unit.step, unit.step)] : amountsFrom(value, unit.step));

  const latest = useRef({ at, value, touched: false });
  useEffect(() => {
    latest.current = { ...latest.current, at, value };
  });
  /** Saves the weight on screen if it isn't yet. One that was only looked at is saved when `asked`.
   * False when it couldn't be. */
  const store = (asked = false) =>
    inTurn(async () => {
      const { at: now, value, touched } = latest.current;
      if (now.kept === undefined && !(asked || touched)) return true;
      if (value === null || value === now.kept) return true;
      await save([now.kept !== undefined ? { table: "workout_logs", edit: { id: now.id, weight_kg: value } } : { table: "workout_logs", row: { id: now.id, item_id: exercise.id, date: day, weight_kg: value } }]);
      latest.current = { ...latest.current, at: { ...now, kept: value } };
      setAt(latest.current.at);
      return true;
    });
  const choose = (next: number) => {
    latest.current = { ...latest.current, value: next, touched: true };
    setChosen(next);
  };
  const step = (by: number) => {
    const next = rounded((latest.current.value ?? 0) + by);
    if (next > 0) choose(next);
  };
  const roll = (next: number) => {
    if (next === (latest.current.value ?? 0)) return;
    choose(next);
    void store();
  };
  useStoreWhenHidden(store);
  const gone = at.kept !== undefined && !stored;
  useCloseWhenGone(gone, onClose);

  /** Goes to another weight of that day with its wheel open, or with none given to a new one. */
  const go = async (other?: string) => {
    if (!(await store())) return;
    const next: At = { id: other ?? crypto.randomUUID(), kept: that.find((lift) => lift.id === other)?.weight_kg, fresh: other === undefined };
    latest.current = { at: next, value: next.kept ?? latest.current.value, touched: false };
    setPlaces(there.includes(at.id) ? there : [...there, at.id]);
    setAt(next);
    setChosen(latest.current.value);
    setEditing(true);
    setOpen(other !== undefined);
  };
  /** A tap on a saved weight, which opened to read. */
  const change = () => {
    setEditing(true);
    setOpen(true);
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

  if (gone) return null;
  const when = earlierDay(day, today) || "Today";
  const rolls = { name: unit.title, words: wheel.map((one) => `${one} ${unit.short}`), value: wheel.indexOf(value ?? 0), onChange: (index: number) => roll(wheel[index]) };
  return (
    <>
      <Sheet
        page={open ? "wheel" : undefined}
        title={exercise.name}
        icon={<ExerciseIcon name={exercise.name} size={20} />}
        tone="workout"
        onClose={() => void leave()}
        left={<RecordTools fresh={at.fresh} editing={editing} onCancel={() => void remove()} onDelete={() => setAsking(true)} onEdit={() => setEditing(true)} add={{ says: exercise.unit === "kg" ? "Add another weight" : "Add another", onAdd: () => void go() }} />}
        right={<Word onClick={() => void leave(true)}>Done</Word>}
      >
        {failed && <NotSaved onRetry={() => void store(true)} />}
        <div className="lines">
          {shown.map((one, i) => (
            <Fragment key={one}>
              {editing && open && one === at.id && <OneWheel {...rolls} />}
              <div className="line">
                {i === 0 && (
                  <span>
                    {when}
                    {before && <small>Previous {amount(before, exercise)} · {dayAndMonth(before.date)}</small>}
                  </span>
                )}
                {editing && one === at.id ? (
                  <Stepper by={`${unit.step} ${unit.short}`} least={(value ?? 0) <= unit.step} onLess={() => step(-unit.step)} onMore={() => step(unit.step)} onEnd={() => void store()}>
                    <div className={value === null ? "rolled empty" : "rolled"}>
                      <RowWheel {...rolls} onTap={() => setOpen(!open)} />
                    </div>
                  </Stepper>
                ) : (
                  <button aria-pressed={one === at.id} onClick={() => (one === at.id ? change() : void go(one))}>
                    <span>{amount(that.find((lift) => lift.id === one)!, exercise)}</span>
                  </button>
                )}
              </div>
            </Fragment>
          ))}
        </div>
      </Sheet>
      {asking && stored && <Confirm question={`Delete ${amount(stored, exercise)}?`} action="Delete" onYes={() => void remove()} onNo={() => setAsking(false)} />}
    </>
  );
}
