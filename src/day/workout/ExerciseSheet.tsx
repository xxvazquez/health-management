"use client";

import { useState, type RefObject } from "react";
import { Field } from "../parts/Fields";
import { Icon } from "../parts/icons";
import { NameSheet } from "../parts/NameSheet";
import { useAdding, useWord } from "../parts/useWord";
import { useKeepUnsaved } from "../parts/unsaved";
import { ANOTHER, LONGEST_UNIT, unitFrom, UNITS, unitTaken, type Exercise } from "./workout";

/** What was filled in: `own` is a unit being typed. */
export interface ExerciseWords {
  name?: string;
  unit?: string;
  own?: string;
}

/** The sheet for one exercise: its name and what it is counted in. Without `exercise` it is for a new one.
 * With `onDelete` nothing is recorded for it, and only then can its unit change. `unsaved` is what was left of it when the app closed. */
export function ExerciseSheet({
  exercise,
  unsaved,
  field,
  units,
  taken,
  onDelete,
  onSave,
  onClose,
}: {
  exercise?: Exercise;
  unsaved?: ExerciseWords;
  field?: RefObject<HTMLInputElement | null>;
  units: string[];
  taken: (name: string, unit: string) => string | null;
  onDelete?: () => void;
  onSave: (name: string, unit: string) => Promise<boolean>;
  onClose: () => void;
}) {
  const kept = exercise !== undefined && !onDelete;
  const name = useWord(undefined, exercise?.name, undefined, unsaved?.name);
  const own = useWord(LONGEST_UNIT, undefined, undefined, unsaved?.own);
  const { adding: typing, field: unitField, toggle, close } = useAdding(!kept && unsaved?.own !== undefined);
  const before = exercise?.unit ?? UNITS[0];
  const [unit, setUnit] = useState((!kept && unsaved?.unit) || before);
  const changed = typing || unit !== before;
  useKeepUnsaved<ExerciseWords>("workout", exercise?.id, changed || name.changed ? { ...(name.changed && { name: name.word }), ...(unit !== before && { unit }), ...(typing && { own: own.word }) } : null);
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
      changed={changed}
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
