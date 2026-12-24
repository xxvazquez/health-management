"use client";

import type { ReactNode } from "react";
import { Icon } from "./icons";
import { useHold } from "./useHold";

export interface BoxGroup {
  words: string[];
  chosen: string[];
  /** What to read below a box or to a screen reader, for a stored word. */
  name?: (word: string) => string;
  /** Shown in the box, with the word below it. */
  icon?: (word: string) => ReactNode;
  /** Shown in the box instead, with nothing below. */
  inside?: (word: string) => ReactNode;
  row?: 5 | 7;
  onPick: (word: string) => void;
  /** Stores another order. Without it the boxes keep their places. */
  onMove?: (words: string[]) => Promise<void>;
  onArchive?: (word: string) => void;
  /** Whether a word can be archived now. */
  canArchive?: (word: string) => boolean;
}

/** One group of choices. The boxes fill the row, five to
 * a row, or seven to line up with the types of a stool.
 * With `fold` the heading opens and closes it, and says what is chosen. */
export function Boxes({
  heading,
  words,
  chosen,
  name = (word) => word,
  icon,
  inside,
  row = 5,
  onPick,
  onMove,
  onArchive,
  canArchive = () => true,
  arranging = false,
  onHold,
  fold,
}: BoxGroup & { heading: string; arranging?: boolean; onHold?: () => void; fold?: { open: boolean; onToggle: () => void } }) {
  const { order, dragged, group } = useHold({ words, arranging, onHold, onMove });
  return (
    <section>
      {fold ? (
        <h3>
          <button className="fold" aria-expanded={fold.open} onClick={fold.onToggle}>
            {heading}
            <small>{!fold.open && chosen.map(name).join(", ")}</small>
            <Icon name="next" size={16} />
          </button>
        </h3>
      ) : (
        <h3>{heading}</h3>
      )}
      {(!fold || fold.open) && (
        <div className={`tiles row${row}${arranging ? " arranging" : ""}`} role="group" aria-label={heading} {...group}>
          {order.map((word) => (
            <div key={word} data-word={word} className={dragged === word ? "held" : undefined}>
              <button aria-label={name(word)} aria-pressed={chosen.includes(word)} onClick={() => !arranging && onPick(word)}>
                <span className="tile">{inside ? inside(word) : icon?.(word)}</span>
                {!inside && <span>{name(word)}</span>}
              </button>
              {arranging && onArchive && canArchive(word) && (
                <button className="away" aria-label={`Archive ${name(word)}`} onClick={() => onArchive(word)}>
                  <i>
                    <Icon name="close" size={12} />
                  </i>
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
