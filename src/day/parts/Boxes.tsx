"use client";

import { type ComponentProps, type ReactNode } from "react";
import { Count } from "./Count";
import { Section } from "./Section";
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
  /** Whether that line stands in red. */
  late?: (word: string) => boolean;
  /** How many times, below its icon. */
  count?: (word: string) => number | null;
  /** What a screen reader says, when that is more than the name. */
  says?: (word: string) => string;
  row?: Columns;
  /** What the numbers in the boxes count. */
  unit?: string;
  onPick: (word: string) => void;
  /** Stores another order. Without it the boxes keep their places. */
  onMove?: (words: string[]) => Promise<unknown>;
}

/** Boxes side by side, filling the row. */
export const BoxRow = ({ label, row = 5, arranging, ...rest }: { label?: string; row?: Columns; arranging?: boolean } & ComponentProps<"div">) => <div className={`tiles row${row}${arranging ? " arranging" : ""}`} role="group" aria-label={label} {...rest} />;

/** One group of choices. The boxes fill the row, five to
 * a row, or seven to line up with the types of a stool.
 * Without a heading, `label` says what they are.
 * `end`, `steady`, `closed` and `keep` are those of its `Section`. */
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
  late,
  count,
  says = name,
  end,
  steady,
  row = 5,
  unit,
  onPick,
  onMove,
  arranging = false,
  onHold,
  closed,
  keep,
}: BoxGroup & { heading?: string; end?: ReactNode; steady?: boolean; label?: string; arranging?: boolean; onHold?: () => void; closed?: boolean; keep?: string }) {
  const { order, dragged, group } = useHold({ words, arranging, onHold: onMove && onHold, onMove });
  const boxes = (
    <BoxRow label={label} row={row} arranging={arranging && !!onMove} {...group}>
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
                {note?.(word) && <i className={late?.(word) ? "late" : undefined}>{note(word)}</i>}
              </span>
            )}
          </button>
        </div>
      ))}
    </BoxRow>
  );
  return heading ? (
    <Section heading={heading} closed={closed} keep={keep} steady={steady} end={unit ? <small>{unit}</small> : end}>
      {boxes}
    </Section>
  ) : (
    <section>{boxes}</section>
  );
}
