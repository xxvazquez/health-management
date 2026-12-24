import { useState } from "react";
import { Word } from "./Button";
import { Icon } from "./icons";
import { isSortedBy, sortedBy } from "./words";

const nameOf = (item: { name: string }) => item.name;
const same = (a: string[], b: string[]) => a.length === b.length && a.every((key, i) => key === b[i]);

/** Sorts a list from A to Z, and from Z to A once it is.
 * `undo` brings back the order from before, until the list changes in another way.
 * It is a line above the list, or only its word, `back`, for beside the button. */
export function useSort(items: { key: string; name: string }[], onOrder: (keys: string[]) => void) {
  const [last, setLast] = useState<{ before: string[]; after: string[]; way: string } | null>(null);
  const now = items.map((item) => item.key);
  const undoable = last !== null && same(last.after, now) && !same(last.before, now) ? last : null;
  const sorted = isSortedBy(items, nameOf);
  const way = sorted ? "Z–A" : "A–Z";
  const sort = () => {
    const next = sortedBy(items, nameOf).map((item) => item.key);
    if (sorted) next.reverse();
    setLast({ before: undoable?.before ?? now, after: next, way });
    onOrder(next);
  };
  const back = undoable && <Word onClick={() => onOrder(undoable.before)}>Undo</Word>;
  return {
    back,
    button: (
      <button aria-label={`Sort ${way}`} disabled={items.length < 2} onClick={sort}>
        <Icon name="sort" />
      </button>
    ),
    undo: undoable && (
      <p className="sorted" role="status">
        Sorted {undoable.way}
        {back}
      </p>
    ),
  };
}
