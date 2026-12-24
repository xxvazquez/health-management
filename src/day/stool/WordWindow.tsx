"use client";

import { useWord } from "../parts/AddWord";
import { NameWindow } from "../parts/NameWindow";
import type { Choice } from "./stool";

/** A window for one of the person's own words. A new name shows on every stool that has it. */
export function WordWindow({ choice, taken, onSave, ...rest }: { choice: Choice; taken: (name: string) => string | null; onDelete?: () => void; onSave: (name: string) => void; onCancel: () => void }) {
  const name = useWord(undefined, choice.name);
  return <NameWindow title="Edit choice" tone="stool" name={name} onSave={() => !name.isIn(taken(name.word)) && onSave(name.word)} {...rest} />;
}
