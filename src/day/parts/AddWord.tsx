"use client";

import { useRef, useState, type FormEvent, type RefObject } from "react";
import { flushSync } from "react-dom";
import { Word } from "./Button";
import { fits } from "./fits";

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

/** A word being typed, as long as it fits below a box, or up to `most` characters
 * for one that never stands there. One that was longer already can only get shorter.
 * `tooLong` can say where the rest goes. */
export function useWord(most?: number, start = "", tooLong = "Oops, too long") {
  const right = (text: string) => (most ? text.length <= most : fits(text));
  const [word, setWord] = useState(start);
  const [wrong, setWrong] = useState<string | null>(null);
  const type = (next: string) => {
    const long = next.length >= word.length && !right(next);
    let kept = next;
    // What was typed too many doesn't push out what stood there. Of what was pasted, the start stays.
    if (long && (next.length <= word.length + 1 || !right(word))) kept = word;
    else if (long) while (!right(kept)) kept = kept.slice(0, -1);
    setWord(kept);
    setWrong(long ? tooLong : null);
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
