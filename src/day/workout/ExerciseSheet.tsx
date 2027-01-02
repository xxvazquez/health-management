"use client";

import { useState, type RefObject } from "react";
import { Field, Fields } from "../parts/Fields";
import { Icon } from "../parts/icons";
import { NameSheet } from "../parts/NameSheet";
import { Section } from "../parts/Section";
import { Switch } from "../parts/Toggle";
import { useAdding, useWord } from "../parts/useWord";
import { useKeepUnsaved } from "../parts/unsaved";
import { ANOTHER, extraUnitsOf, LONGEST_UNIT, unitFrom, UNITS, unitTaken, type Exercise } from "./workout";

/** What was filled in: `own` is a unit being typed, and `other` one to record beside it. */
export interface ExerciseWords {
  name?: string;
  unit?: string;
  own?: string;
  extras?: string[];
  other?: string;
}

/** The sheet for one exercise: its name, what it is counted in, and what else is recorded with it. Without `exercise` it is for a new one.
 * With `onDelete` nothing is recorded for it, and only then can its unit change. What else is recorded can always change, because what there is stays. `unsaved` is what was left of it when the app closed. */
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
  onSave: (name: string, unit: string, extras: string[]) => Promise<boolean>;
  onClose: () => void;
}) {
  const kept = exercise !== undefined && !onDelete;
  const name = useWord(undefined, exercise?.name, undefined, unsaved?.name);
  const own = useWord(LONGEST_UNIT, undefined, undefined, unsaved?.own);
  const { adding: typing, field: unitField, toggle, close } = useAdding(!kept && unsaved?.own !== undefined);
  const before = exercise?.unit ?? UNITS[0];
  const [unit, setUnit] = useState((!kept && unsaved?.unit) || before);
  const other = useWord(LONGEST_UNIT, undefined, undefined, unsaved?.other);
  const { adding: typingOther, field: otherField, toggle: toggleOther } = useAdding(unsaved?.other !== undefined);
  const had = exercise?.extras ?? [];
  const [extras, setExtras] = useState(unsaved?.extras ?? had);
  const turned = extras.length !== had.length || extras.some((one) => !had.includes(one));
  const changed = typing || unit !== before || typingOther || turned;
  useKeepUnsaved<ExerciseWords>("workout", exercise?.id, changed || name.changed ? { ...(name.changed && { name: name.word }), ...(unit !== before && { unit }), ...(typing && { own: own.word }), ...(turned && { extras }), ...(typingOther && { other: other.word }) } : null);
  const pick = (word: string) => {
    if (word === ANOTHER) return toggle();
    setUnit(word);
    close();
  };
  const offered = extraUnitsOf(units, typing ? ANOTHER : unit);
  const save = () => {
    const chosen = typing ? unitFrom(own.word, units) : unit;
    if (name.isIn(taken(name.word, chosen)) || (typing && own.isIn(unitTaken(own.word))) || (typingOther && other.isIn(unitTaken(other.word)))) return undefined;
    const all = typingOther ? [...extras, unitFrom(other.word, offered)] : extras;
    return onSave(name.word, chosen, [...new Set(all)].filter((one) => one !== chosen));
  };
  return (
    <NameSheet
      title={exercise ? "Edit exercise" : "New exercise"}
      tone="workout"
      name={name}
      field={field}
      ready={(!typing || own.fine) && (!typingOther || other.fine)}
      changed={changed}
      note={kept && "You can’t change units: it has records."}
      onDelete={onDelete}
      onSave={save}
      onClose={onClose}
      more={
        <Section heading="Also record">
          <Fields>
            {offered.map((one) => (
              <Field key={one} label={one}>
                <Switch on={extras.includes(one)} onTurn={(on) => setExtras(on ? [...extras, one] : extras.filter((there) => there !== one))} />
              </Field>
            ))}
            <Field label="Other">
              <Switch on={typingOther} onTurn={toggleOther} />
            </Field>
            {typingOther && (
              <Field label="Your unit" wrong={other.wrong}>
                <input ref={otherField} aria-invalid={other.wrong !== null} value={other.word} enterKeyHint="done" autoComplete="off" onChange={(event) => other.type(event.target.value)} />
              </Field>
            )}
          </Fields>
        </Section>
      }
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
