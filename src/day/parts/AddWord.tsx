"use client";

import { useState, type FormEvent, type RefObject } from "react";

/** A field for a word of one's own. `taken` says where a word already is. */
export function AddWord({ field, taken, onAdd }: { field: RefObject<HTMLInputElement | null>; taken: (word: string) => string | null; onAdd: (word: string) => void }) {
  const [word, setWord] = useState("");
  const [there, setThere] = useState<string | null>(null);
  const add = (event: FormEvent) => {
    event.preventDefault();
    if (!word.trim()) return;
    const where = taken(word);
    setThere(where);
    if (where) return;
    onAdd(word);
    setWord("");
  };
  return (
    <form className="add" onSubmit={add}>
      <input
        ref={field}
        aria-label="New choice"
        placeholder="New choice"
        value={word}
        enterKeyHint="done"
        autoComplete="off"
        onChange={(event) => {
          setWord(event.target.value);
          setThere(null);
        }}
      />
      <button disabled={!word.trim()}>Add</button>
      {there && <p role="alert">It’s already in {there}.</p>}
    </form>
  );
}
