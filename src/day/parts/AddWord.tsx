"use client";

import { useRef, useState, type FormEvent, type RefObject } from "react";
import { flushSync } from "react-dom";
import { Word } from "./Button";

/** As much as fits below a box in two or three lines. */
export const LONGEST = 24;

/** Whether the field is open. It opens and closes with +. */
export function useAdding() {
  const [adding, setAdding] = useState(false);
  const field = useRef<HTMLInputElement>(null);
  // An iPhone only brings up the keyboard for a field focused during the tap itself.
  const toggle = () => {
    flushSync(() => setAdding(!adding));
    field.current?.focus();
  };
  return { adding, field, toggle, close: () => setAdding(false) };
}

/** A word being typed, up to `longest` characters. One that was longer already can only get shorter. */
export function useWord(most = LONGEST, start = "") {
  const longest = Math.max(most, start.length);
  const [word, setWord] = useState(start);
  const [wrong, setWrong] = useState<string | null>(null);
  const type = (next: string) => {
    const long = next.length > longest;
    // What was typed too many doesn't push out what stood there.
    setWord(!long ? next : word.length === longest ? word : next.slice(0, longest));
    setWrong(long ? "Oops, too long" : null);
  };
  /** Says where the word already is, if anywhere. */
  const isIn = (where: string | null) => {
    setWrong(where && `It’s already in ${where}.`);
    return where !== null;
  };
  return { word, wrong, type, isIn };
}

/** A field for a word of one's own. `taken` says where a word already is. */
export function AddWord({ field, taken, onAdd }: { field: RefObject<HTMLInputElement | null>; taken: (word: string) => string | null; onAdd: (word: string) => void }) {
  const { word, wrong, type, isIn } = useWord();
  const add = (event: FormEvent) => {
    event.preventDefault();
    if (!word.trim()) return;
    if (isIn(taken(word))) return;
    onAdd(word);
    type("");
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
