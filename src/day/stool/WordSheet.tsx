"use client";

import type { RefObject } from "react";
import { NameSheet } from "../parts/NameSheet";
import { useWord } from "../parts/useWord";
import { useKeepUnsaved } from "../parts/unsaved";
import { keyOf, type OwnSection } from "./arrange";
import type { Choice } from "./stool";

/** A name that was typed, and in which section. */
export interface ChoiceWords {
  section: OwnSection;
  name: string;
}

/** The sheet for one of the person's own words, or for a new one without `choice`. A new name shows on every stool that has it. `unsaved` is what was left of it when the app closed. */
export function WordSheet({ section, choice, unsaved, taken, onSave, ...rest }: { section: OwnSection; choice?: Choice; unsaved?: ChoiceWords; field?: RefObject<HTMLInputElement | null>; taken: (name: string) => string | null; onDelete?: () => void; onSave: (name: string) => Promise<boolean>; onClose: () => void }) {
  const name = useWord(undefined, choice?.name, undefined, unsaved?.name);
  useKeepUnsaved<ChoiceWords>("stool", choice && keyOf(choice), name.changed ? { section, name: name.word } : null);
  return <NameSheet title={choice ? "Edit choice" : "New choice"} tone="stool" name={name} onSave={() => (name.isIn(taken(name.word)) ? undefined : onSave(name.word))} {...rest} />;
}
