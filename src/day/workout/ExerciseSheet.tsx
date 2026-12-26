"use client";

import { useState, type RefObject } from "react";
import { Field } from "../parts/Fields";
import { Icon } from "../parts/icons";
import { NameSheet } from "../parts/NameSheet";
import { useAdding, useWord } from "../parts/useWord";
import { ANOTHER, LONGEST_UNIT, unitFrom, UNITS, unitTaken, type Exercise } from "./workout";

/** The sheet for one exercise: its name and what it is counted in. Without `exercise` it is for a new one.
 * With `onDelete` nothing is recorded for it, and only then can its unit change. */
export function ExerciseSheet({
  exercise,
  field,
  units,
  taken,
  onDelete,
  onSave,
  onClose,
}: {
  exercise?: Exercise;
  field?: RefObject<HTMLInputElement | null>;
  units: string[];
  taken: (name: string, unit: string) => string | null;
  onDelete?: () => void;
  onSave: (name: string, unit: string) => Promise<boolean>;
  onClose: () => void;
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
    if (name.isIn(taken(name.word, chosen)) || (typing && own.isIn(unitTaken(own.word)))) return undefined;
    return onSave(name.word, chosen);
  };
  return (
    <NameSheet
      title={exercise ? "Edit exercise" : "New exercise"}
      tone="workout"
      name={name}
      field={field}
      ready={!typing || own.fine}
      changed={typing || unit !== (exercise?.unit ?? UNITS[0])}
      note={kept && "You can’t change units: it has records."}
      onDelete={onDelete}
      onSave={save}
      onClose={onClose}
    >
      <Field label="Unit">
        <select value={typing ? ANOTHER : unit} disabled={kept} onChange={(event) => pick(event.target.value)}>
          {units.map((word) => (
            <option key={word}>{word}</option>
          ))}
          <option value={ANOTHER}>Other…</option>
        </select>
        {!kept && <Icon name="choose" size={16} />}
      </Field>
      {typing && (
        <Field label="Your unit" wrong={own.wrong}>
          <input ref={unitField} aria-invalid={own.wrong !== null} value={own.word} enterKeyHint="done" autoComplete="off" onChange={(event) => own.type(event.target.value)} />
        </Field>
      )}
    </NameSheet>
  );
}
