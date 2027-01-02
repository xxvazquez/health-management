"use client";

import { useRef, useState } from "react";
import { flushSync } from "react-dom";
import { fits } from "./fits";

/** Whether what asks for a new one is open, with its `field`. */
export function useAdding<Field extends HTMLElement = HTMLInputElement>(open = false) {
  const [adding, setAdding] = useState(open);
  const field = useRef<Field>(null);
  // An iPhone only brings up the keyboard for a field focused during the tap itself.
  const toggle = () => {
    flushSync(() => setAdding(!adding));
    field.current?.focus();
  };
  return { adding, field, toggle, close: () => setAdding(false) };
}

/** A word being typed, as long as it fits in two short lines, or up to `most` characters
 * for one that is not a name. One that was longer already can only get shorter.
 * A longer one stays as typed, but isn't `fine` until it is shorter: it is never saved cut off.
 * `tooLong` can say where the rest goes, and `typed` is what was typed before and not saved. */
export function useWord(most?: number, start = "", tooLong = "Too long", typed = start) {
  const fitting = (text: string) => text.length <= start.length || (most ? text.length <= most : fits(text));
  const [word, setWord] = useState(typed);
  const [wrong, setWrong] = useState<string | null>(fitting(typed) ? null : tooLong);
  const type = (next: string) => {
    setWord(next);
    setWrong(fitting(next) ? null : tooLong);
  };
  /** Says where the word already is, if anywhere. */
  const isIn = (where: string | null) => {
    setWrong(where && `It’s already in ${where}.`);
    return where !== null;
  };
  return { word, wrong, changed: word !== start, fine: word.trim() !== "" && fitting(word), type, isIn };
}
