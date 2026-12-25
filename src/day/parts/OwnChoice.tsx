"use client";

import { useState } from "react";
import { useWord } from "./AddWord";
import { Field } from "./Fields";
import { Icon } from "./icons";

const OTHER = "\n";
const LONGEST = 40;

/** A row that offers what there is already, or a word of one's own. `none` is what an empty one is called. */
export function OwnChoice({ label, value, words, none, onPick }: { label: string; value: string; words: string[]; none: string; onPick: (word: string) => void }) {
  const [typing, setTyping] = useState(false);
  const own = useWord(LONGEST);
  const all = [...new Set([...words, value])].filter(Boolean);
  return (
    <>
      <Field label={label}>
        <select
          value={typing ? OTHER : value}
          onChange={({ target }) => {
            setTyping(target.value === OTHER);
            onPick(target.value === OTHER ? own.word : target.value);
          }}
        >
          <option value="">{none}</option>
          {all.map((word) => !(typing && word === own.word) && <option key={word}>{word}</option>)}
          <option value={OTHER}>Other…</option>
        </select>
        <Icon name="choose" size={16} />
      </Field>
      {typing && (
        <Field label="New" wrong={own.wrong}>
          <input
            autoFocus
            aria-label={`New ${label.toLowerCase()}`}
            value={own.word}
            enterKeyHint="done"
            autoComplete="off"
            onChange={({ target }) => {
              own.type(target.value);
              if (target.value.length <= LONGEST) onPick(target.value);
            }}
          />
        </Field>
      )}
    </>
  );
}
