"use client";

import type { ReactNode } from "react";
import { Choices, type ChoiceGroup, type Placed } from "./Choices";

type Columns = 4 | 5 | 7;

export interface BoxGroup extends ChoiceGroup {
  /** Shown in the box. */
  inside?: (word: string) => ReactNode;
  row?: Columns;
  /** What the numbers in the boxes count. */
  unit?: string;
}

const tiles = (row: Columns) => `tiles row${row}`;

/** Boxes side by side, filling the row. */
export const BoxRow = ({ label, row = 5, children }: { label: string; row?: Columns; children: ReactNode }) => <div className={tiles(row)} role="group" aria-label={label}>{children}</div>;

/** One group of choices on a scale, or of drawings. What has a name stands in `Things`. The boxes fill the row, five to
 * a row, or seven to line up with the types of a stool. */
export function Boxes({ chosen, name = (word) => word, says = name, inside, row = 5, unit, end, ...rest }: BoxGroup & Placed) {
  return (
    <Choices look={tiles(row)} end={unit ? <small>{unit}</small> : end} {...rest}>
      {(word, pick) => (
        <button aria-label={says(word)} aria-pressed={chosen.includes(word)} onClick={pick}>
          <span className="tile">{inside?.(word)}</span>
        </button>
      )}
    </Choices>
  );
}
