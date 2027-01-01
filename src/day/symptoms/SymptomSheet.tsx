"use client";

import { useState, type RefObject } from "react";
import { Field } from "../parts/Fields";
import { Icon } from "../parts/icons";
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

export interface GroupWords {
  name?: string;
  /** The group it stands after, by its id. Empty for the first place. */
  after?: string;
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

const FIRST = "";

/** The sheet for a group: its name, and which of the `others` it stands after. `place` is how many of them stand before it. */
export function GroupSheet({ group, others, place, unsaved, taken, onSave, onClose }: { group: { id: string; name: string }; others: { id: string; name: string }[]; place: number; unsaved?: GroupWords; taken: (name: string) => string | null; onSave: (name: string, after?: string) => Promise<boolean>; onClose: () => void }) {
  const before = others[place - 1]?.id ?? FIRST;
  const name = useWord(undefined, group.name, undefined, unsaved?.name);
  const [after, setAfter] = useState(unsaved?.after ?? before);
  const moved = after !== before;
  useKeepUnsaved<GroupWords>("symptom groups", group.id, moved || name.changed ? { ...(name.changed && { name: name.word }), ...(moved && { after }) } : null);
  return (
    <NameSheet title="Edit group" tone="symptoms" name={name} changed={moved} onSave={() => (name.isIn(taken(name.word)) ? undefined : onSave(name.word, moved ? after : undefined))} onClose={onClose}>
      {others.length > 0 && (
        <Field label="Place">
          <select value={after} onChange={({ target }) => setAfter(target.value)}>
            <option value={FIRST}>First</option>
            {others.map((other) => (
              <option key={other.id} value={other.id}>
                After {other.name}
              </option>
            ))}
          </select>
          <Icon name="choose" size={16} />
        </Field>
      )}
    </NameSheet>
  );
}
