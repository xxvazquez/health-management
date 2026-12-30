"use client";

import { useState } from "react";
import { Field } from "./Fields";
import { Icon } from "./icons";

const OTHER = "\n";
const LONGEST = 40;

/** A row that offers what there is already, or a word of one's own. `none` is what an empty one is called. */
export function OwnChoice({ label, value, words, none, onPick }: { label: string; value: string; words: string[]; none: string; onPick: (word: string) => void }) {
  const [typing, setTyping] = useState(false);
  const [own, setOwn] = useState("");
  const all = [...new Set([...words, value])].filter(Boolean);
  return (
    <>
      <Field label={label}>
        <select
          value={typing ? OTHER : value}
          onChange={({ target }) => {
            setTyping(target.value === OTHER);
            onPick(target.value === OTHER ? own : target.value);
          }}
        >
          <option value="">{none}</option>
          {all.map((word) => !(typing && word === own) && <option key={word}>{word}</option>)}
          <option value={OTHER}>Other…</option>
        </select>
        <Icon name="choose" size={16} />
      </Field>
      {typing && (
        <Field label="New">
          <input
            autoFocus
            aria-label={`New ${label.toLowerCase()}`}
            value={own}
            maxLength={LONGEST}
            enterKeyHint="done"
            autoComplete="off"
            onChange={({ target }) => {
              setOwn(target.value);
              onPick(target.value);
            }}
          />
        </Field>
      )}
    </>
  );
}
