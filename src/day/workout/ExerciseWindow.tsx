"use client";

import { useState, type FormEvent, type RefObject } from "react";
import { useAdding, useWord } from "../parts/AddWord";
import { Field, Fields } from "../parts/Fields";
import { Icon } from "../parts/icons";
import { Answers, Tools, Window } from "../parts/Sheet";
import { ANOTHER, LONGEST_UNIT, unitFrom, UNITS, unitTaken, type Exercise } from "./workout";

/** A window for one exercise: its name and what it is counted in. Without `exercise` it is for a new one.
 * With `onDelete` nothing is recorded for it, and only then can its unit change. */
export function ExerciseWindow({
  exercise,
  field,
  units,
  taken,
  onDelete,
  onSave,
  onCancel,
}: {
  exercise?: Exercise;
  field?: RefObject<HTMLInputElement | null>;
  units: string[];
  taken: (name: string) => string | null;
  onDelete?: () => void;
  onSave: (name: string, unit: string) => void;
  onCancel: () => void;
}) {
  const name = useWord(undefined, exercise?.name);
  const own = useWord(LONGEST_UNIT);
  const { adding: typing, field: unitField, toggle, close } = useAdding();
  const [unit, setUnit] = useState(exercise?.unit ?? UNITS[0]);
  const kept = exercise !== undefined && !onDelete;
  const ready = name.word.trim() !== "" && (!typing || own.word.trim() !== "");
  const wrong = name.wrong ?? (typing ? own.wrong : null);
  const pick = (word: string) => {
    if (word === ANOTHER) return toggle();
    setUnit(word);
    close();
  };
  const save = (event: FormEvent) => {
    event.preventDefault();
    if (!ready || name.isIn(taken(name.word)) || (typing && own.isIn(unitTaken(own.word)))) return;
    onSave(name.word, typing ? unitFrom(own.word, units) : unit);
  };
  return (
    <Window
      title={exercise ? "Edit exercise" : "New exercise"}
      tone="workout"
      onCancel={onCancel}
      left={
        onDelete && (
          <Tools>
            <button aria-label="Delete" onClick={onDelete}>
              <Icon name="bin" />
            </button>
          </Tools>
        )
      }
    >
      <form onSubmit={save}>
        <Fields>
          <Field label="Name">
            <input ref={field} aria-invalid={name.wrong !== null} value={name.word} enterKeyHint="done" autoComplete="off" onChange={(event) => name.type(event.target.value)} />
          </Field>
          <Field label="Unit">
            <select value={typing ? ANOTHER : unit} disabled={kept} onChange={(event) => pick(event.target.value)}>
              {units.map((word) => (
                <option key={word}>{word}</option>
              ))}
              <option value={ANOTHER}>Other…</option>
            </select>
            {!kept && <Icon name="next" size={16} />}
          </Field>
          {typing && (
            <Field label="Your unit">
              <input ref={unitField} aria-invalid={own.wrong !== null} value={own.word} enterKeyHint="done" autoComplete="off" onChange={(event) => own.type(event.target.value)} />
            </Field>
          )}
        </Fields>
        {wrong ? <p role="alert">{wrong}</p> : kept && <p>What you recorded is in {unit}, so the unit stays.</p>}
        <Answers action={exercise ? "Save" : "Add"} disabled={!ready} onNo={onCancel} />
      </form>
    </Window>
  );
}
