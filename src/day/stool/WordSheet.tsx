"use client";

import type { RefObject } from "react";
import { NameSheet } from "../parts/NameSheet";
import { useWord } from "../parts/useWord";
import type { Choice } from "./stool";

/** The sheet for one of the person's own words, or for a new one without `choice`. A new name shows on every stool that has it. */
export function WordSheet({ choice, taken, onSave, ...rest }: { choice?: Choice; field?: RefObject<HTMLInputElement | null>; taken: (name: string) => string | null; onDelete?: () => void; onSave: (name: string) => Promise<boolean>; onClose: () => void }) {
  const name = useWord(undefined, choice?.name);
  return <NameSheet title={choice ? "Edit choice" : "New choice"} tone="stool" name={name} onSave={() => (name.isIn(taken(name.word)) ? undefined : onSave(name.word))} {...rest} />;
}
