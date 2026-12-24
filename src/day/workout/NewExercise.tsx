"use client";

import { useState, type FormEvent, type RefObject } from "react";
import { useAdding, useWord } from "../parts/AddWord";
import { Field, Fields } from "../parts/Fields";
import { Icon } from "../parts/icons";
import { Answers, Window } from "../parts/Sheet";
import { ANOTHER, LONGEST_UNIT, unitFrom, UNITS, unitTaken } from "./workout";

/** A window for a new exercise: its name and what it is counted in. */
export function NewExercise({ field, units, taken, onAdd, onCancel }: { field: RefObject<HTMLInputElement | null>; units: string[]; taken: (name: string) => string | null; onAdd: (name: string, unit: string) => void; onCancel: () => void }) {
  const name = useWord();
  const own = useWord(LONGEST_UNIT);
  const { adding: typing, field: unitField, toggle, close } = useAdding();
  const [unit, setUnit] = useState(UNITS[0]);
  const ready = name.word.trim() !== "" && (!typing || own.word.trim() !== "");
  const wrong = name.wrong ?? (typing ? own.wrong : null);
  const pick = (word: string) => {
    if (word === ANOTHER) return toggle();
    setUnit(word);
    close();
  };
  const add = (event: FormEvent) => {
    event.preventDefault();
    if (!ready || name.isIn(taken(name.word)) || (typing && own.isIn(unitTaken(own.word)))) return;
    onAdd(name.word, typing ? unitFrom(own.word, units) : unit);
  };
  return (
    <Window title="New exercise" tone="workout" onCancel={onCancel}>
      <form onSubmit={add}>
        <Fields>
          <Field label="Name">
            <input ref={field} aria-invalid={name.wrong !== null} value={name.word} enterKeyHint="done" autoComplete="off" onChange={(event) => name.type(event.target.value)} />
          </Field>
          <Field label="Unit">
            <select value={typing ? ANOTHER : unit} onChange={(event) => pick(event.target.value)}>
              {units.map((word) => (
                <option key={word}>{word}</option>
              ))}
              <option value={ANOTHER}>Other…</option>
            </select>
            <Icon name="next" size={16} />
          </Field>
          {typing && (
            <Field label="Your unit">
              <input ref={unitField} aria-invalid={own.wrong !== null} value={own.word} enterKeyHint="done" autoComplete="off" onChange={(event) => own.type(event.target.value)} />
            </Field>
          )}
        </Fields>
        {wrong && <p role="alert">{wrong}</p>}
        <Answers action="Add" disabled={!ready} onNo={onCancel} />
      </form>
    </Window>
  );
}
