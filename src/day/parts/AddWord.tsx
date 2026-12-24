"use client";

import { useState, type FormEvent, type RefObject } from "react";
import { Word } from "./Button";

/** As much as fits below a box in two or three lines. */
export const LONGEST = 24;

/** A field for a word of one's own. `taken` says where a word already is. */
export function AddWord({ field, taken, onAdd }: { field: RefObject<HTMLInputElement | null>; taken: (word: string) => string | null; onAdd: (word: string) => void }) {
  const [word, setWord] = useState("");
  const [wrong, setWrong] = useState<string | null>(null);
  const type = (next: string) => {
    const long = next.length > LONGEST;
    // What was typed too many doesn't push out what stood there.
    setWord(!long ? next : word.length === LONGEST ? word : next.slice(0, LONGEST));
    setWrong(long ? "Oops, too long" : null);
  };
  const add = (event: FormEvent) => {
    event.preventDefault();
    if (!word.trim()) return;
    const where = taken(word);
    setWrong(where && `It’s already in ${where}.`);
    if (where) return;
    onAdd(word);
    setWord("");
  };
  return (
    <form className="add" onSubmit={add}>
      <input ref={field} aria-label="New choice" aria-invalid={wrong !== null} placeholder="New choice" value={word} enterKeyHint="done" autoComplete="off" onChange={(event) => type(event.target.value)} />
      <Word submit disabled={!word.trim()}>
        Add
      </Word>
      {wrong && <p role="alert">{wrong}</p>}
    </form>
  );
}
