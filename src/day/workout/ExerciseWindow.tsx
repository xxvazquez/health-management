"use client";

import { useState, type RefObject } from "react";
import { useAdding, useWord } from "../parts/AddWord";
import { Field } from "../parts/Fields";
import { Icon } from "../parts/icons";
import { NameWindow } from "../parts/NameWindow";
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
  taken: (name: string, unit: string) => string | null;
  onDelete?: () => void;
  onSave: (name: string, unit: string) => void;
  onCancel: () => void;
}) {
  const name = useWord(undefined, exercise?.name);
  const own = useWord(LONGEST_UNIT);
  const { adding: typing, field: unitField, toggle, close } = useAdding();
  const [unit, setUnit] = useState(exercise?.unit ?? UNITS[0]);
  const kept = exercise !== undefined && !onDelete;
  const pick = (word: string) => {
    if (word === ANOTHER) return toggle();
    setUnit(word);
    close();
  };
  const save = () => {
    const chosen = typing ? unitFrom(own.word, units) : unit;
    if (name.isIn(taken(name.word, chosen)) || (typing && own.isIn(unitTaken(own.word)))) return;
    onSave(name.word, chosen);
  };
  return (
    <NameWindow
      title={exercise ? "Edit exercise" : "New exercise"}
      tone="workout"
      action={exercise ? "Save" : "Add"}
      name={name}
      field={field}
      ready={!typing || own.word.trim() !== ""}
      wrong={name.wrong ?? (typing ? own.wrong : null)}
      note={kept && "You can’t change units: it has data."}
      onDelete={onDelete}
      onSave={save}
      onCancel={onCancel}
    >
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
    </NameWindow>
  );
}
