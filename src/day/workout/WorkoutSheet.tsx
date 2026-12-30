"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { useData } from "@/data/DataProvider";
import { Word } from "../parts/Button";
import { Icon } from "../parts/icons";
import { Hint } from "../parts/Message";
import { NotSaved } from "../parts/NotSaved";
import { Confirm, RecordTools, Sheet } from "../parts/Sheet";
import { useRepeat } from "../parts/useRepeat";
import { useCloseWhenGone, useInTurn, useStoreWhenHidden } from "../parts/useSaving";
import { dayAndMonth, earlierDay } from "../time";
import { OneWheel } from "../parts/Wheels";
import { ExerciseIcon } from "./ExerciseIcon";
import { useWorkout } from "./useWorkout";
import { amount, amountsFrom, readAmount, rounded, unitOf, type Exercise } from "./workout";

interface At {
  id: string;
  kept?: number;
  fresh: boolean;
}

/** One exercise on one day. A new weight starts from the last one. Done keeps
 * it as it stands; every other way out keeps it only if it was changed, so that
 * looking records nothing. Cancel takes it away. A saved one opens to read, so that no tap
 * changes it by accident. The one that changes has less and more beside it, and a tap on the number opens a wheel for a large change. A second tap types it. */
export function WorkoutSheet({ exercise, day, today, id, onClose }: { exercise: Exercise; day: string; today: string; id?: string; onClose: () => void }) {
  const { save } = useData();
  const { lifts } = useWorkout();
  /** The weight on screen. `kept` is its saved value, once it is a record. */
  const [at, setAt] = useState<At>(() => ({ id: id ?? crypto.randomUUID(), kept: lifts.find((lift) => lift.id === id)?.weight_kg, fresh: id === undefined }));
  const [editing, setEditing] = useState(id === undefined);
  const [typed, setTyped] = useState<string | null>(null);
  const [wrong, setWrong] = useState(false);
  /** What is on the wheel, while it is open. */
  const [wheel, setWheel] = useState<string[] | null>(null);
  const [typing, setTyping] = useState(false);
  const { failed, inTurn } = useInTurn();
  const [asking, setAsking] = useState(false);
  const unit = unitOf(exercise.unit);

  const mine = lifts.filter((lift) => lift.item_id === exercise.id);
  const that = mine.filter((lift) => lift.date === day);
  const before = mine.filter((lift) => lift.date < day).at(-1);
  const stored = that.find((lift) => lift.id === at.id);
  // Changing a weight makes it the newest. The rows keep their places meanwhile.
  const [places, setPlaces] = useState(() => that.map((lift) => lift.id));
  const there = [...places.filter((other) => that.some((lift) => lift.id === other)), ...that.map((lift) => lift.id).filter((other) => !places.includes(other))];
  /** Every weight of the day once, with the one being changed among them, also before it is saved. */
  const shown = there.includes(at.id) ? there : [...there, at.id];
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
  };

  const roll = (next: string) => {
    if (next === latest.current.text) return;
    type(next);
    void store();
  };
  /** The first tap opens the wheel and the second the keyboard, as in the clock of a phone. Without a number there is nothing to roll from, so it is typed. */
  const tapNumber = (field: HTMLInputElement) => {
    const value = readAmount(text);
    if (typing) return;
    if (!wheel && value !== null) return setWheel(amountsFrom(value, unit.step));
    // The keyboard of a phone only comes with a new focus.
    field.inputMode = "decimal";
    field.blur();
    field.focus();
    field.select();
    setTyping(true);
  };

  const less = useRepeat(() => step(-unit.step), () => void store());
  const more = useRepeat(() => step(unit.step), () => void store());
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
    const value = readAmount(latest.current.text);
    setWheel(wheel && value !== null ? amountsFrom(value, unit.step) : null);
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

  if (gone) return null;
  const when = earlierDay(day, today) || "Today";
  /** The field is as wide as what is in it, so that the unit stands right behind. */
  const letters = { "--letters-in": Math.max(text.length, 1) } as CSSProperties;
  return (
    <>
      <Sheet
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
            <div key={one} className="line">
              {i === 0 && (
                <span>
                  {when}
                  {before && <small>Previous {amount(before, exercise)} · {dayAndMonth(before.date)}</small>}
                </span>
              )}
              {editing && one === at.id ? (
                <div className="stepper">
                  <button aria-label={`${unit.step} ${unit.short} less`} disabled={(readAmount(text) ?? 0) <= unit.step} {...less}>
                    <span className="tile"><Icon name="minus" size={16} /></span>
                  </button>
                  <label>
                    <input
                      aria-label={`${unit.title} in ${unit.short}`}
                      aria-invalid={wrong}
                      inputMode={typing || !text ? "decimal" : "none"}
                      enterKeyHint="done"
                      autoComplete="off"
                      placeholder="0"
                      style={letters}
                      value={text}
                      onFocus={() => !text && setTyping(true)}
                      onClick={(event) => tapNumber(event.currentTarget)}
                      onChange={(event) => type(event.target.value)}
                      onBlur={() => {
                        setTyping(false);
                        void store();
                      }}
                      onKeyDown={(event) => event.key === "Enter" && event.currentTarget.blur()}
                    />
                    {unit.short}
                    <Icon name="choose" size={14} />
                  </label>
                  <button aria-label={`${unit.step} ${unit.short} more`} {...more}>
                    <span className="tile"><Icon name="plus" size={16} /></span>
                  </button>
                </div>
              ) : (
                <button aria-pressed={one === at.id} onClick={() => one !== at.id && void go(one)}>
                  <span>{amount(that.find((lift) => lift.id === one)!, exercise)}</span>
                </button>
              )}
            </div>
          ))}
        </div>
        {editing && wrong && <Hint>Enter a number above 0.</Hint>}
        {editing && wheel && <OneWheel name={unit.title} words={wheel} value={wheel.indexOf(String(readAmount(text)))} onChange={(index) => roll(wheel[index])} />}
      </Sheet>
      {asking && stored && <Confirm question={`Delete ${amount(stored, exercise)}?`} action="Delete" onYes={() => void remove()} onNo={() => setAsking(false)} />}
    </>
  );
}
