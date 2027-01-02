"use client";

import { useState, type RefObject } from "react";
import { Hint } from "../parts/Message";
import { NameSheet } from "../parts/NameSheet";
import { OwnChoice } from "../parts/OwnChoice";
import { useKeepUnsaved } from "../parts/unsaved";
import { useWord } from "../parts/useWord";

/** What was filled in. */
export interface FoodWords {
  name?: string;
  group?: string;
}

/** The sheet for one ingredient: its name and its group, one there is or a new one. Without `food` it is for a new one, which can begin with what was searched for. Only one that is `kept` opens again after the phone closed the app. */
export function FoodSheet({ food, unsaved, kept, field, groups, taken, onDelete, onSave, onClose }: { food?: { id: string; name: string; group: string }; unsaved?: FoodWords; kept?: boolean; field?: RefObject<HTMLInputElement | null>; groups: string[]; taken: (name: string) => string | null; onDelete?: () => void; onSave: (words: { name: string; group: string }) => Promise<boolean>; onClose: () => void }) {
  const before = food?.group ?? "";
  const name = useWord(undefined, food?.name, undefined, unsaved?.name);
  const [group, setGroup] = useState(unsaved?.group ?? before);
  const moved = group !== before;
  useKeepUnsaved<FoodWords>("meals", food?.id, kept && (moved || name.changed) ? { ...(name.changed && { name: name.word }), ...(moved && { group }) } : null);
  return (
    <NameSheet title={`${food ? "Edit" : "New"} ingredient`} tone="meals" name={name} field={field} ready={group.trim() !== ""} changed={moved} onDelete={onDelete} onSave={() => (name.isIn(taken(name.word)) ? undefined : onSave({ name: name.word, group }))} onClose={onClose}>
      <OwnChoice label="Group" value={group} words={groups} none="Choose" onPick={setGroup} />
      {name.fine && !group.trim() && <Hint>Choose a group, or type a new one.</Hint>}
    </NameSheet>
  );
}
