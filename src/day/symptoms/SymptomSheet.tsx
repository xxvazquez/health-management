"use client";

import { useContext, useState, type RefObject } from "react";
import { AREAS } from "../areas";
import { Field } from "../parts/Fields";
import { GroupSheet } from "../parts/GroupSheet";
import { Icon } from "../parts/icons";
import { Hint } from "../parts/Message";
import { NameSheet } from "../parts/NameSheet";
import { OwnChoice } from "../parts/OwnChoice";
import { useKeepUnsaved } from "../parts/unsaved";
import { useWord } from "../parts/useWord";
import { sameWord } from "../parts/words";
import type { SymptomCard } from "./symptoms";
import { CALLED, WhichCard } from "./useSymptoms";

/** What was filled in. */
export interface SymptomWords {
  name?: string;
  group?: string;
}
export interface GroupWords {
  name?: string;
  card?: SymptomCard;
}

/** The sheet for one symptom or feeling: its name and its group, one there is or a new one, but none of those that stand `elsewhere`. Without `symptom` it is for a new one. */
export function SymptomSheet({ symptom, unsaved, field, groups, elsewhere, taken, onDelete, onSave, onClose }: { symptom?: { id: string; name: string; group: string }; unsaved?: SymptomWords; field?: RefObject<HTMLInputElement | null>; groups: string[]; elsewhere: string[]; taken: (name: string) => string | null; onDelete?: () => void; onSave: (name: string, group: string) => Promise<boolean>; onClose: () => void }) {
  const card = useContext(WhichCard);
  const before = symptom?.group ?? "";
  const name = useWord(undefined, symptom?.name, undefined, unsaved?.name);
  const [group, setGroup] = useState(unsaved?.group ?? before);
  const changed = group !== before;
  const away = elsewhere.some((other) => sameWord(other, group));
  useKeepUnsaved<SymptomWords>(card, symptom?.id, changed || name.changed ? { ...(name.changed && { name: name.word }), ...(changed && { group }) } : null);
  return (
    <NameSheet title={`${symptom ? "Edit" : "New"} ${CALLED[card].one}`} tone={card} name={name} field={field} ready={group.trim() !== "" && !away} changed={changed} onDelete={onDelete} onSave={() => (name.isIn(taken(name.word)) ? undefined : onSave(name.word, group))} onClose={onClose}>
      <OwnChoice label="Group" value={group} words={groups} none="Choose" onPick={setGroup} />
      {away && <Hint>{`This group is in ${AREAS[card === "symptoms" ? "feelings" : "symptoms"].name}.`}</Hint>}
      {name.fine && !group.trim() && <Hint>Choose a group, or type a new one.</Hint>}
    </NameSheet>
  );
}

/** The sheet for a group: its name, and the card it stands on. `here` and `elsewhere` are the names of the other groups, on this card and on the other. */
export function SymptomGroupSheet({ group, unsaved, here, elsewhere, onSave, onClose }: { group: { id: string; name: string }; unsaved?: GroupWords; here: string[]; elsewhere: string[]; onSave: (name: string, card: SymptomCard) => Promise<boolean>; onClose: () => void }) {
  const before = useContext(WhichCard);
  const other = before === "symptoms" ? "feelings" : "symptoms";
  const [card, setCard] = useState(unsaved?.card ?? before);
  const moved = card !== before;
  /** A name stands on one card only. */
  const taken = (name: string) => (elsewhere.some((one) => sameWord(one, name)) ? AREAS[other].name : moved && here.some((one) => sameWord(one, name)) ? AREAS[before].name : null);
  return (
    <GroupSheet group={group} form={`${before} groups`} tone={before} unsaved={unsaved} names={moved ? [] : here} taken={taken} more={moved ? { card } : undefined} onSave={(name) => onSave(name, card)} onClose={onClose}>
      <Field label="Card">
        <select value={card} onChange={({ target }) => setCard(target.value as SymptomCard)}>
          {(["symptoms", "feelings"] as const).map((one) => (
            <option key={one} value={one}>
              {AREAS[one].name}
            </option>
          ))}
        </select>
        <Icon name="choose" size={16} />
      </Field>
    </GroupSheet>
  );
}
