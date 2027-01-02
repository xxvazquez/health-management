"use client";

import { Fragment, useEffect, useRef, useState, type ReactNode } from "react";
import { useData } from "@/data/DataProvider";
import { Word } from "../parts/Button";
import { Menu } from "../parts/Menu";
import { NotSaved } from "../parts/NotSaved";
import { Confirm, RecordTools, Sheet } from "../parts/Sheet";
import { Stepper } from "../parts/Stepper";
import { useChanges, useCloseWhenGone, useInTurn, useStoreWhenHidden } from "../parts/useSaving";
import { amountIn } from "../../../supabase/functions/_shared/records";
import { dayAndMonth, earlierDay } from "../time";
import { OneWheel, RowWheel } from "../parts/Wheels";
import { ExerciseIcon } from "./ExerciseIcon";
import { useWorkout } from "./useWorkout";
import { amount, amountsFrom, changeExercise, editOf, extrasOf, extraText, extraUnitsOf, lastBefore, rounded, unitsOf, unitTitle, unitOf, wholeText, type Exercise, type Lift } from "./workout";

interface At {
  id: string;
  /** Whether it is a record already. */
  kept: boolean;
  fresh: boolean;
  /** What else is asked for: the extras of the exercise, and any that was recorded with it before. */
  extras: string[];
}
type Amounts = Record<string, number | null>;

const atOf = (exercise: Exercise, lift?: Lift): At => ({ id: lift?.id ?? crypto.randomUUID(), kept: lift !== undefined, fresh: lift === undefined, extras: [...new Set([...exercise.extras, ...(lift ? extrasOf(exercise, [lift]) : [])])] });

/** One number that changes: less and more beside it, and the number itself rolls. With `open` its wheel stands above it, so that the number stays under the finger.
 * Null is no number. The main one starts at 0 then, which is never recorded. One that is `optional` can go back to none. */
function Counter({ unit, value, optional, open, onStep, onRoll, onEnd, onTap, children }: { unit: string; value: number | null; optional?: boolean; open: boolean; onStep: (by: number) => void; onRoll: (value: number | null) => void; onEnd: () => void; onTap: () => void; children?: ReactNode }) {
  const { short, step, title } = unitOf(unit);
  /** What is on the wheel. It changes only for a number that isn't on it. */
  const [wheel, setWheel] = useState<(number | null)[]>([]);
  if (!wheel.includes(value) || (!optional && value !== null && wheel[0] === null)) setWheel([...(optional || value === null ? [null] : []), ...amountsFrom(value ?? step, step)]);
  const rolls = { name: title, words: wheel.map((one) => `${one ?? (optional ? "–" : 0)} ${short}`), value: wheel.indexOf(value), onChange: (index: number) => onRoll(wheel[index]) };
  return (
    <>
      {open && <OneWheel {...rolls} />}
      <div className={optional ? "line with" : "line"}>
        {children}
        <Stepper by={`${step} ${short}`} least={optional ? value === null : (value ?? 0) <= step} onLess={() => onStep(-step)} onMore={() => onStep(step)} onEnd={onEnd}>
          <div className={value === null ? "rolled empty" : "rolled"}>
            <RowWheel {...rolls} onTap={onTap} />
          </div>
        </Stepper>
      </div>
    </>
  );
}

/** One exercise on one day. A new weight starts from the last one. Done keeps
 * it as it stands; every other way out keeps it only if it was changed, so that
 * looking records nothing. Cancel takes it away. A saved one opens to read, so that no tap
 * changes it by accident. What else the exercise has stands below its number, and stays empty until it is chosen.
 * More of it is turned on below that, for the exercise and not only for this day. */
export function WorkoutSheet({ exercise: opened, day, today, id, onClose }: { exercise: Exercise; day: string; today: string; id?: string; onClose: () => void }) {
  const { save, read } = useData();
  const { exercises, lifts } = useWorkout();
  const exercise = exercises.find((one) => one.id === opened.id) ?? opened;
  const main = exercise.unit;
  const [at, setAt] = useState<At>(() => atOf(exercise, lifts.find((lift) => lift.id === id)));
  const [editing, setEditing] = useState(id === undefined);
  /** The unit whose wheel is open. */
  const [open, setOpen] = useState<string | null>(null);
  /** What was chosen here and isn't saved yet, by unit. */
  const [chosen, setChosen] = useState<Amounts>({});
  const { failed, inTurn } = useInTurn();
  const turning = useChanges();
  const [asking, setAsking] = useState(false);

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
  /** What is on screen. The main one is null for an exercise without a weight, until one is chosen; any other until it is recorded. */
  const values: Amounts = { [main]: start?.weight_kg ?? null, ...Object.fromEntries(at.extras.map((unit) => [unit, stored?.extras[unit] ?? null])), ...chosen };

  const latest = useRef({ at, values, chosen, touched: false });
  useEffect(() => {
    latest.current = { ...latest.current, at, values };
  });
  /** Saves what is on screen if it isn't yet. One that was only looked at is saved when `asked`.
   * False when it couldn't be. */
  const store = (asked = false) =>
    inTurn(async () => {
      const { at: now, values, chosen: saved, touched } = latest.current;
      if (!now.kept) {
        const { [main]: weight_kg, ...others } = values;
        if (!(asked || touched) || weight_kg === null) return true;
        await save([{ table: "workout_logs", row: { id: now.id, item_id: exercise.id, date: day, weight_kg, ...editOf({}, main, others) } }]);
        latest.current.at = { ...now, kept: true };
        setAt(latest.current.at);
      } else {
        // Whatever arrived from another device meanwhile stays.
        const row = (await read("workout_logs")).find((lift) => lift.id === now.id);
        const edit = row && editOf(row, main, saved);
        if (edit) await save([{ table: "workout_logs", edit: { id: now.id, ...edit } }]);
      }
      const unsaved = (all: Amounts) => Object.fromEntries(Object.entries(all).filter(([unit, value]) => saved[unit] !== value));
      latest.current.chosen = unsaved(latest.current.chosen);
      setChosen(unsaved);
      return true;
    });
  const choose = (unit: string, next: number | null) => {
    const { values, chosen } = latest.current;
    latest.current = { ...latest.current, values: { ...values, [unit]: next }, chosen: { ...chosen, [unit]: next }, touched: true };
    setChosen(latest.current.chosen);
  };
  const step = (unit: string, by: number) => {
    const next = rounded((latest.current.values[unit] ?? 0) + by);
    if (next > 0) choose(unit, next);
    else if (unit !== main) choose(unit, null);
  };
  const roll = (unit: string, next: number | null) => {
    if (next === latest.current.values[unit]) return;
    choose(unit, next);
    void store();
  };
  const more = extraUnitsOf(unitsOf(exercises), main).filter((unit) => !at.extras.includes(unit));
  /** Turns on one more thing to record with this exercise, and opens its wheel. */
  const turnOn = async (unit: string) => {
    const done = await turning.change(async () => (exercise.extras.includes(unit) ? [] : changeExercise(exercise, exercise.name, exercise.unit, [...exercise.extras, unit])));
    if (!done) return;
    setAt((now) => ({ ...now, extras: [...new Set([...now.extras, unit])] }));
    setOpen(unit);
  };
  useStoreWhenHidden(store);
  const gone = at.kept && !stored;
  useCloseWhenGone(gone, onClose);

  /** Goes to another weight of that day with its wheel open, or with none given to a new one. */
  const go = async (other?: string) => {
    if (!(await store())) return;
    const next = atOf(exercise, that.find((lift) => lift.id === other));
    const first: Amounts = next.kept ? {} : { [main]: latest.current.values[main] };
    latest.current = { at: next, values: first, chosen: first, touched: false };
    setPlaces(there.includes(at.id) ? there : [...there, at.id]);
    setAt(next);
    setChosen(first);
    setEditing(true);
    setOpen(next.kept ? main : null);
  };
  /** A tap on a saved weight, which opened to read. */
  const change = () => {
    setEditing(true);
    setOpen(main);
  };
  const leave = async (asked = false) => {
    if (await store(asked)) onClose();
  };
  const remove = async () => {
    setAsking(false);
    const removed = await inTurn(async () => {
      if (latest.current.at.kept) await save([{ table: "workout_logs", remove: { id: at.id } }]);
      return true;
    });
    if (removed) onClose();
  };

  if (gone) return null;
  const when = earlierDay(day, today) || "Today";
  const counter = (unit: string) => ({ unit, value: values[unit], open: open === unit, onStep: (by: number) => step(unit, by), onRoll: (next: number | null) => roll(unit, next), onEnd: () => void store(), onTap: () => setOpen(open === unit ? null : unit) });
  return (
    <>
      <Sheet
        title={exercise.name}
        icon={<ExerciseIcon name={exercise.name} size={20} />}
        tone="workout"
        onClose={() => void leave()}
        left={<RecordTools fresh={at.fresh} editing={editing} onCancel={() => void remove()} onDelete={() => setAsking(true)} onEdit={() => setEditing(true)} add={{ says: main === "kg" ? "Add another weight" : "Add another", onAdd: () => void go() }} />}
        right={<Word onClick={() => void leave(true)}>Done</Word>}
      >
        {failed && <NotSaved onRetry={() => void store(true)} />}
        {turning.failed && <NotSaved />}
        <div className="lines">
          {shown.map((one, i) => {
            const lift = that.find((other) => other.id === one);
            const about = i === 0 && (
              <span>
                {when}
                {before && <small>Previous {amount(before, exercise)} · {dayAndMonth(before.date)}</small>}
              </span>
            );
            if (editing && one === at.id)
              return (
                <Fragment key={one}>
                  <Counter {...counter(main)} key={main}>
                    {about || (at.extras.length > 0 && <span>{unitTitle(main)}</span>)}
                  </Counter>
                  {/* Without a main number there is no record to hold the others. */}
                  {values[main] !== null &&
                    at.extras.map((unit) => (
                      <Counter {...counter(unit)} key={unit} optional>
                        <span>
                          {unitTitle(unit)}
                          {before && unit in before.extras && <small>Previous {amountIn(before.extras[unit], unit)}</small>}
                        </span>
                      </Counter>
                    ))}
                  {values[main] !== null && more.length > 0 && (
                    <div className="line with">
                      <span>Also record</span>
                      <Menu label="Also record" shown="Choose" value="" onPick={(unit) => void turnOn(unit)}>
                        <option value="" hidden>Choose</option>
                        {more.map((unit) => (
                          <option key={unit} value={unit}>
                            {unitTitle(unit)}
                          </option>
                        ))}
                      </Menu>
                    </div>
                  )}
                </Fragment>
              );
            const extra = extraText(lift!, exercise);
            return (
              <div key={one} className="line">
                {about}
                <button aria-label={wholeText(lift!, exercise)} aria-pressed={one === at.id} onClick={() => (one === at.id ? change() : void go(one))}>
                  <span>
                    {amount(lift!, exercise)}
                    {extra && <small>{extra}</small>}
                  </span>
                </button>
              </div>
            );
          })}
        </div>
      </Sheet>
      {asking && stored && <Confirm question={`Delete ${wholeText(stored, exercise)}?`} action="Delete" onYes={() => void remove()} onNo={() => setAsking(false)} />}
    </>
  );
}
