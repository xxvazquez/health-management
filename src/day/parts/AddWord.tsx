"use client";

import { useRef, useState, type FormEvent, type RefObject } from "react";
import { flushSync } from "react-dom";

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

/** A field for a word of one's own, up to `longest` characters. `taken` says where a word already is. */
export function AddWord({ what = "New choice", longest = LONGEST, field, taken, onAdd }: { what?: string; longest?: number; field: RefObject<HTMLInputElement | null>; taken: (word: string) => string | null; onAdd: (word: string) => void }) {
  const [word, setWord] = useState("");
  const [wrong, setWrong] = useState<string | null>(null);
  const type = (next: string) => {
    const long = next.length > longest;
    // What was typed too many doesn't push out what stood there.
    setWord(!long ? next : word.length === longest ? word : next.slice(0, longest));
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
      <input ref={field} aria-label={what} aria-invalid={wrong !== null} placeholder={what} value={word} enterKeyHint="done" autoComplete="off" onChange={(event) => type(event.target.value)} />
      <button disabled={!word.trim()}>Add</button>
      {wrong && <p role="alert">{wrong}</p>}
    </form>
  );
}
