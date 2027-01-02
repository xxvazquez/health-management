"use client";

import type { ReactNode } from "react";
import { NameSheet } from "./NameSheet";
import { useKeepUnsaved, type Form } from "./unsaved";
import { useWord } from "./useWord";
import { sameWord } from "./words";

/** What was filled in. */
export interface GroupWords {
  name?: string;
}

/** The sheet for the name of a group. With the name of another one in `names` the two become one, and one that is `taken` is refused.
 * Whatever else it asks for stands in `children`, and `more` is what was changed there. */
export function GroupSheet({ group, form, tone, unsaved, names, taken, more, onSave, onClose, children }: { group: { id: string; name: string }; form: Form; tone: string; unsaved?: GroupWords; names: string[]; taken?: (name: string) => string | null; more?: object; onSave: (name: string) => Promise<boolean>; onClose: () => void; children?: ReactNode }) {
  const name = useWord(undefined, group.name, undefined, unsaved?.name);
  useKeepUnsaved<GroupWords>(form, group.id, more || name.changed ? { ...(name.changed && { name: name.word }), ...more } : null);
  const other = names.find((one) => one !== group.name && sameWord(one, name.word));
  return (
    <NameSheet title="Edit group" tone={tone} name={name} changed={more !== undefined} note={other && `${other} is there already. Saving puts the two together.`} onSave={() => (name.isIn(taken?.(name.word) ?? null) ? undefined : onSave(name.word))} onClose={onClose}>
      {children}
    </NameSheet>
  );
}
