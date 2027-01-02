import { useState } from "react";
import { Word } from "./Button";
import { Icon } from "./icons";
import { isSortedBy, sortedBy } from "./words";

const nameOf = (item: { name: string }) => item.name;
const same = (a: string[], b: string[]) => a.length === b.length && a.every((key, i) => key === b[i]);

/** Sorts a list from A to Z, and from Z to A once it is.
 * Its icon is small, as on a heading, or has another `size` in the header of a sheet. `back` is the word that brings back the order from before, until the list changes in another way. */
export function useSort(items: { key: string; name: string }[], onOrder: (keys: string[]) => void, size = 16) {
  const [last, setLast] = useState<{ before: string[]; after: string[] } | null>(null);
  const now = items.map((item) => item.key);
  const undoable = last !== null && same(last.after, now) && !same(last.before, now) ? last : null;
  const sorted = isSortedBy(items, nameOf);
  const way = sorted ? "Z–A" : "A–Z";
  const sort = () => {
    const next = sortedBy(items, nameOf).map((item) => item.key);
    if (sorted) next.reverse();
    setLast({ before: undoable?.before ?? now, after: next });
    onOrder(next);
  };
  return {
    back: undoable && <Word onClick={() => onOrder(undoable.before)}>Undo</Word>,
    button: (
      <button aria-label={`Sort ${way}`} disabled={items.length < 2} onClick={sort}>
        <Icon name="sort" size={size} />
      </button>
    ),
  };
}
