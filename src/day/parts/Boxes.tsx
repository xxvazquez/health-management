"use client";

import { useState, type ComponentProps, type ReactNode } from "react";
import { Count } from "./Count";
import { Icon } from "./icons";
import { ConfirmArchive } from "./Sheet";
import { useHold } from "./useHold";

type Columns = 5 | 7;

export interface BoxGroup {
  words: string[];
  chosen: string[];
  /** What to read below a box or to a screen reader, for a stored word. */
  name?: (word: string) => string;
  /** Shown in the box, with the word below it. */
  icon?: (word: string) => ReactNode;
  /** Shown in the box instead, with nothing below. */
  inside?: (word: string) => ReactNode;
  /** A colour of its own for a chosen one, as a class. */
  tone?: (word: string) => string | undefined;
  /** A small line below its name. */
  note?: (word: string) => string | null;
  /** A number in its corner. */
  count?: (word: string) => number | null;
  /** What a screen reader says, when that is more than the name. */
  says?: (word: string) => string;
  row?: Columns;
  /** What the numbers in the boxes count. */
  unit?: string;
  onPick: (word: string) => void;
  /** Stores another order. Without it the boxes keep their places. */
  onMove?: (words: string[]) => Promise<void>;
  onArchive?: (word: string) => void;
  /** Whether a word can be archived now. */
  canArchive?: (word: string) => boolean;
}

/** Boxes side by side, filling the row. */
export const BoxRow = ({ label, row = 5, arranging, ...rest }: { label?: string; row?: Columns; arranging?: boolean } & ComponentProps<"div">) => <div className={`tiles row${row}${arranging ? " arranging" : ""}`} role="group" aria-label={label} {...rest} />;

/** One group of choices. The boxes fill the row, five to
 * a row, or seven to line up with the types of a stool.
 * Without a heading, `label` says what they are.
 * `end` stands at the right of the heading, and only while it is open.
 * With `fold` the heading opens and closes it. */
export function Boxes({
  heading,
  label = heading,
  words,
  chosen,
  name = (word) => word,
  icon,
  inside,
  tone,
  note,
  count,
  says = name,
  end,
  row = 5,
  unit,
  onPick,
  onMove,
  onArchive,
  canArchive = () => true,
  arranging = false,
  onHold,
  fold,
}: BoxGroup & { heading?: string; end?: ReactNode; label?: string; arranging?: boolean; onHold?: () => void; fold?: { open: boolean; onToggle: () => void } }) {
  const [archiving, setArchiving] = useState<string | null>(null);
  const hold = () => {
    setArchiving(null);
    onHold?.();
  };
  const { order, dragged, group } = useHold({ words, arranging, onHold: onHold && hold, onMove });
  return (
    <section>
      {fold ? (
        <h3>
          <button className="fold" aria-expanded={fold.open} onClick={fold.onToggle}>
            {heading}
            <Icon name="next" size={16} />
          </button>
          {fold.open && end}
        </h3>
      ) : (
        heading && (
          <h3>
            {heading}
            {end}
            {unit && <small>{unit}</small>}
          </h3>
        )
      )}
      {(!fold || fold.open) && (
        <BoxRow label={label} row={row} arranging={arranging} {...group}>
          {order.map((word) => (
            <div key={word} data-word={word} className={dragged === word ? "held" : undefined}>
              <button aria-label={says(word)} className={chosen.includes(word) ? tone?.(word) : undefined} aria-pressed={chosen.includes(word)} onClick={() => !arranging && onPick(word)}>
                <span className="tile">
                  {inside ? inside(word) : icon?.(word)}
                  <Count n={count?.(word)} />
                </span>
                {!inside && (
                  <span>
                    <span className="two">{name(word)}</span>
                    {note?.(word) && <i>{note(word)}</i>}
                  </span>
                )}
              </button>
              {arranging && onArchive && canArchive(word) && (
                <button className="away" aria-label={`Archive ${name(word)}`} onClick={() => setArchiving(word)}>
                  <i>
                    <Icon name="close" size={12} />
                  </i>
                </button>
              )}
            </div>
          ))}
        </BoxRow>
      )}
      {arranging && archiving !== null && (
        <ConfirmArchive
          name={name(archiving)}
          onYes={() => {
            onArchive?.(archiving);
            setArchiving(null);
          }}
          onNo={() => setArchiving(null)}
        />
      )}
    </section>
  );
}
