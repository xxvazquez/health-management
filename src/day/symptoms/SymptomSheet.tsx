"use client";

import { useState, type RefObject } from "react";
import { Hint } from "../parts/Message";
import { NameSheet } from "../parts/NameSheet";
import { OwnChoice } from "../parts/OwnChoice";
import { useKeepUnsaved } from "../parts/unsaved";
import { useWord } from "../parts/useWord";

/** What was filled in. */
export interface SymptomWords {
  name?: string;
  group?: string;
}

/** The sheet for one symptom: its name and its group, one there is or a new one. Without `symptom` it is for a new one. */
export function SymptomSheet({ symptom, unsaved, field, groups, taken, onDelete, onSave, onClose }: { symptom?: { id: string; name: string; group: string }; unsaved?: SymptomWords; field?: RefObject<HTMLInputElement | null>; groups: string[]; taken: (name: string) => string | null; onDelete?: () => void; onSave: (name: string, group: string) => Promise<boolean>; onClose: () => void }) {
  const before = symptom?.group ?? "";
  const name = useWord(undefined, symptom?.name, undefined, unsaved?.name);
  const [group, setGroup] = useState(unsaved?.group ?? before);
  const changed = group !== before;
  useKeepUnsaved<SymptomWords>("symptoms", symptom?.id, changed || name.changed ? { ...(name.changed && { name: name.word }), ...(changed && { group }) } : null);
  return (
    <NameSheet title={symptom ? "Edit symptom" : "New symptom"} tone="symptoms" name={name} field={field} ready={group.trim() !== ""} changed={changed} onDelete={onDelete} onSave={() => (name.isIn(taken(name.word)) ? undefined : onSave(name.word, group))} onClose={onClose}>
      <OwnChoice label="Group" value={group} words={groups} none="Choose" onPick={setGroup} />
      {name.fine && !group.trim() && <Hint>Choose a group, or type a new one.</Hint>}
    </NameSheet>
  );
}

/** The sheet for the name of a group. */
export function GroupSheet({ group, unsaved, taken, onSave, onClose }: { group: { id: string; name: string }; unsaved?: SymptomWords; taken: (name: string) => string | null; onSave: (name: string) => Promise<boolean>; onClose: () => void }) {
  const name = useWord(undefined, group.name, undefined, unsaved?.name);
  useKeepUnsaved<SymptomWords>("symptom groups", group.id, name.changed ? { name: name.word } : null);
  return <NameSheet title="Edit group" tone="symptoms" name={name} onSave={() => (name.isIn(taken(name.word)) ? undefined : onSave(name.word))} onClose={onClose} />;
}
